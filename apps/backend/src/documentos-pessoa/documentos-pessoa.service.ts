import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DocumentoAnaliseAdmin,
  DocumentoPessoaResumo,
  DocumentosDoPerfil,
  TipoDocumentoResumo,
} from '@festival-de-verao/shared-types';
import { AdminRole, DocumentoPessoaStatus, Prisma } from '@prisma/client';
import { ReadStream } from 'fs';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { StorageService } from '../common/storage/storage.service';
import { DependentesService } from '../dependentes/dependentes.service';
import { PrismaService } from '../prisma/prisma.service';
import { AvaliarDocumentoPessoaDto } from './dtos/avaliar-documento-pessoa.dto';

const MAX_NOME_ARQUIVO = 150;
const EXTENSOES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const SELECT_RESUMO = {
  id: true,
  nomeArquivo: true,
  status: true,
  motivoRecusa: true,
  updatedAt: true,
  usuarioId: true,
  dependenteId: true,
  tipo: { select: { slug: true } },
} as const;

export interface LinhaResumo {
  id: string;
  nomeArquivo: string;
  status: DocumentoPessoaResumo['status'];
  motivoRecusa: string | null;
  updatedAt: Date;
  tipo: { slug: string };
}

/**
 * O multer entrega o nome original lido como latin1; nomes com acento chegam como "CÃ³pia".
 * Reinterpreta os bytes como UTF-8 e só aceita o resultado se ele for UTF-8 válido.
 */
function decodificarNomeMulter(nome: string): string {
  const utf8 = Buffer.from(nome, 'latin1').toString('utf8');
  return utf8.includes('\uFFFD') ? nome : utf8;
}

/** Escopo dos documentos reaproveitáveis (do perfil); os outros usam o id da inscrição. */
export const ESCOPO_PERFIL = 'PERFIL';

/** Dono de um documento: titular (U:), dependente (D:) ou menor sem conta identificado pelo CPF (C:). */
export interface DonoDocumento {
  donoChave: string;
  tipoId: string;
  escopo: string;
  usuarioId?: string | null;
  dependenteId?: string | null;
  cpfAvulso?: string | null;
}

export interface ArquivoAberto {
  stream: ReadStream;
  mimeType: string;
  nomeArquivo: string;
}

export interface ArquivoRecebido {
  buffer: Buffer;
  originalname?: string;
}

@Injectable()
export class DocumentosPessoaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly dependentes: DependentesService,
  ) {}

  async listarTipos(): Promise<TipoDocumentoResumo[]> {
    const tipos = await this.prisma.tipoDocumento.findMany({
      where: { ativo: true },
      orderBy: { ordem: 'asc' },
    });
    return tipos.map((t) => this.serializarTipo(t));
  }

  async listar(usuarioId: string): Promise<DocumentosDoPerfil> {
    const [tipos, titular, dependentes, documentos] = await Promise.all([
      this.prisma.tipoDocumento.findMany({
        where: { ativo: true, reaproveitavel: true },
        orderBy: { ordem: 'asc' },
      }),
      this.prisma.user.findUnique({
        where: { id: usuarioId },
        select: { id: true, nomeCompleto: true },
      }),
      this.prisma.dependente.findMany({
        where: { responsavelId: usuarioId },
        orderBy: { nomeCompleto: 'asc' },
        select: { id: true, nomeCompleto: true },
      }),
      this.prisma.documentoPessoa.findMany({
        where: { ...this.filtroDoDono(usuarioId), escopo: ESCOPO_PERFIL },
        select: SELECT_RESUMO,
      }),
    ]);

    if (!titular) {
      throw new NotFoundException('Conta não encontrada.');
    }

    return {
      tipos: tipos.map((t) => this.serializarTipo(t)),
      limiteBytes: this.storage.getMaxUploadBytes(),
      pessoas: [
        {
          pessoa: { tipo: 'titular', id: titular.id, nome: titular.nomeCompleto },
          documentos: documentos
            .filter((d) => d.usuarioId === usuarioId)
            .map((d) => this.serializar(d)),
        },
        ...dependentes.map((dep) => ({
          pessoa: {
            tipo: 'dependente' as const,
            id: dep.id,
            nome: dep.nomeCompleto,
          },
          documentos: documentos
            .filter((d) => d.dependenteId === dep.id)
            .map((d) => this.serializar(d)),
        })),
      ],
    };
  }

  async enviar(
    usuarioId: string,
    tipoSlug: string,
    dependenteId: string | undefined,
    arquivo: ArquivoRecebido | undefined,
  ): Promise<DocumentoPessoaResumo> {
    // Dono primeiro: para dependente de outra pessoa, 404 antes de qualquer gravação
    if (dependenteId) {
      await this.dependentes.buscarDoResponsavel(usuarioId, dependenteId);
    }

    const tipo = await this.prisma.tipoDocumento.findFirst({
      where: { slug: tipoSlug, ativo: true },
    });
    if (!tipo) {
      throw new NotFoundException('Tipo de documento não encontrado.');
    }
    if (!tipo.reaproveitavel) {
      throw new BadRequestException('Este documento é enviado pela inscrição.');
    }
    if (!arquivo?.buffer?.length) {
      throw new BadRequestException('Selecione o arquivo do documento.');
    }

    const documento = await this.gravar(
      {
        donoChave: this.donoChave(usuarioId, dependenteId),
        tipoId: tipo.id,
        escopo: ESCOPO_PERFIL,
        usuarioId: dependenteId ? null : usuarioId,
        dependenteId: dependenteId ?? null,
      },
      arquivo,
    );
    return this.serializar(documento);
  }

  /**
   * Grava (ou troca) o arquivo de um documento e o deixa em análise. Usado pelo perfil e pelas inscrições; quem chama
   * já conferiu que a pessoa pode enviar para aquele dono.
   */
  async gravar(dono: DonoDocumento, arquivo: ArquivoRecebido): Promise<LinhaResumo> {
    if (!arquivo?.buffer?.length) {
      throw new BadRequestException('Selecione o arquivo do documento.');
    }
    const { donoChave, tipoId, escopo } = dono;
    const chave = { donoChave_tipoId_escopo: { donoChave, tipoId, escopo } };
    const anterior = await this.prisma.documentoPessoa.findUnique({
      where: chave,
      select: { caminhoArquivo: true },
    });

    const salvo = await this.storage.salvarArquivo(arquivo.buffer);
    const nomeArquivo = this.limparNomeArquivo(
      decodificarNomeMulter(arquivo.originalname ?? ''),
      salvo.mimeType,
    );
    const dadosArquivo = {
      caminhoArquivo: salvo.caminhoArquivo,
      mimeType: salvo.mimeType,
      tamanhoBytes: salvo.tamanhoBytes,
      nomeArquivo,
      status: 'EM_ANALISE' as const,
    };

    let documento: LinhaResumo;
    try {
      documento = await this.prisma.documentoPessoa.upsert({
        where: chave,
        create: {
          ...dadosArquivo,
          donoChave,
          tipoId,
          escopo,
          usuarioId: dono.usuarioId ?? null,
          dependenteId: dono.dependenteId ?? null,
          cpfAvulso: dono.cpfAvulso ?? null,
        },
        update: {
          ...dadosArquivo,
          motivoRecusa: null,
          avaliadoPorId: null,
          avaliadoEm: null,
        },
        select: SELECT_RESUMO,
      });
    } catch (error) {
      await this.storage.excluirArquivos([salvo.caminhoArquivo]);
      throw error;
    }

    if (anterior && anterior.caminhoArquivo !== salvo.caminhoArquivo) {
      await this.storage.excluirArquivos([anterior.caminhoArquivo]);
    }

    return documento;
  }

  async abrirArquivo(usuarioId: string, id: string): Promise<ArquivoAberto> {
    const documento = await this.prisma.documentoPessoa.findFirst({
      where: { id, ...this.filtroDoDono(usuarioId) },
      select: { caminhoArquivo: true, mimeType: true, nomeArquivo: true },
    });
    if (!documento) {
      throw new NotFoundException('Documento não encontrado.');
    }
    return {
      stream: this.storage.abrirStreamLeitura(documento.caminhoArquivo),
      mimeType: documento.mimeType,
      nomeArquivo: documento.nomeArquivo,
    };
  }

  donoChave(usuarioId: string, dependenteId?: string): string {
    return dependenteId ? `D:${dependenteId}` : `U:${usuarioId}`;
  }

  /** Nome para mostrar e baixar: sem caminho, só letras, números, espaço, ponto, hífen e sublinhado. */
  limparNomeArquivo(original: string, mimeType: string): string {
    const extensao = EXTENSOES[mimeType] ?? 'bin';
    const base = original.split(/[\\/]/).pop() ?? '';
    const limpo = base.replace(/[^\p{L}\p{N}_.\- ]/gu, '_').trim();
    if (!limpo || /^[._]+$/.test(limpo)) {
      return `documento.${extensao}`;
    }
    if (limpo.length <= MAX_NOME_ARQUIVO) {
      return limpo;
    }
    const sufixo = `.${extensao}`;
    return limpo.slice(0, MAX_NOME_ARQUIVO - sufixo.length) + sufixo;
  }

  private filtroDoDono(usuarioId: string) {
    return {
      OR: [{ usuarioId }, { dependente: { responsavelId: usuarioId } }],
    };
  }

  private serializarTipo(t: {
    id: string;
    slug: string;
    nome: string;
    descricao: string | null;
    reaproveitavel: boolean;
  }): TipoDocumentoResumo {
    return {
      id: t.id,
      slug: t.slug,
      nome: t.nome,
      descricao: t.descricao,
      reaproveitavel: t.reaproveitavel,
    };
  }

  private serializar(d: LinhaResumo): DocumentoPessoaResumo {
    return {
      id: d.id,
      tipoSlug: d.tipo.slug,
      nomeArquivo: d.nomeArquivo,
      enviadoEm: d.updatedAt.toISOString(),
      status: d.status,
      motivoRecusa: d.motivoRecusa,
    };
  }

  async listarParaAdmin(
    admin: AuthenticatedAdmin,
  ): Promise<DocumentoAnaliseAdmin[]> {
    const where: Prisma.DocumentoPessoaWhereInput =
      admin.role === AdminRole.GESTOR_MODALIDADE
        ? this.filtroGestor(admin.id)
        : {};

    const docs = await this.prisma.documentoPessoa.findMany({
      where,
      orderBy: [{ status: 'asc' }, { updatedAt: 'asc' }],
      select: {
        id: true,
        status: true,
        motivoRecusa: true,
        mimeType: true,
        nomeArquivo: true,
        updatedAt: true,
        tipo: { select: { nome: true } },
        usuario: { select: { nomeCompleto: true } },
        dependente: {
          select: {
            nomeCompleto: true,
            responsavel: { select: { nomeCompleto: true } },
          },
        },
      },
    });

    return docs.map((d) => this.serializarParaAdmin(d));
  }

  async obterArquivoParaAdmin(
    admin: AuthenticatedAdmin,
    id: string,
  ): Promise<ArquivoAberto> {
    const doc = await this.prisma.documentoPessoa.findUnique({
      where: { id },
      select: {
        id: true,
        caminhoArquivo: true,
        mimeType: true,
        nomeArquivo: true,
        usuarioId: true,
        dependente: { select: { responsavelId: true } },
      },
    });
    if (!doc) throw new NotFoundException('Documento não encontrado.');
    await this.garantirPermissaoGestor(
      admin,
      doc.usuarioId ?? doc.dependente?.responsavelId ?? null,
    );
    return {
      stream: this.storage.abrirStreamLeitura(doc.caminhoArquivo),
      mimeType: doc.mimeType,
      nomeArquivo: doc.nomeArquivo,
    };
  }

  async avaliarPorAdmin(
    admin: AuthenticatedAdmin,
    id: string,
    dto: AvaliarDocumentoPessoaDto,
  ): Promise<DocumentoAnaliseAdmin> {
    let motivoRecusaFinal: string | null = null;
    if (dto.status === DocumentoPessoaStatus.RECUSADO) {
      const limpo = (dto.motivoRecusa || '').trim();
      if (limpo.length < 5) {
        throw new BadRequestException(
          'Informe o motivo da recusa com pelo menos 5 caracteres.',
        );
      }
      motivoRecusaFinal = limpo;
    }

    const existente = await this.prisma.documentoPessoa.findUnique({
      where: { id },
      select: {
        id: true,
        usuarioId: true,
        dependente: { select: { responsavelId: true } },
      },
    });
    if (!existente) throw new NotFoundException('Documento não encontrado.');
    await this.garantirPermissaoGestor(
      admin,
      existente.usuarioId ?? existente.dependente?.responsavelId ?? null,
    );

    const atualizado = await this.prisma.documentoPessoa.update({
      where: { id },
      data: {
        status: dto.status,
        motivoRecusa: motivoRecusaFinal,
        avaliadoPorId: admin.id,
        avaliadoEm: new Date(),
      },
      select: {
        id: true,
        status: true,
        motivoRecusa: true,
        mimeType: true,
        nomeArquivo: true,
        updatedAt: true,
        tipo: { select: { nome: true } },
        usuario: { select: { nomeCompleto: true } },
        dependente: {
          select: {
            nomeCompleto: true,
            responsavel: { select: { nomeCompleto: true } },
          },
        },
      },
    });

    return this.serializarParaAdmin(atualizado);
  }

  private filtroGestor(coordenadorId: string): Prisma.DocumentoPessoaWhereInput {
    const inscritoNaModalidade: Prisma.UserWhereInput = {
      inscricoes: {
        some: { categoria: { modalidade: { coordenadorId } } },
      },
    };
    return {
      OR: [
        { usuario: inscritoNaModalidade },
        { dependente: { responsavel: inscritoNaModalidade } },
      ],
    };
  }

  private async garantirPermissaoGestor(
    admin: AuthenticatedAdmin,
    titularId: string | null,
  ): Promise<void> {
    if (admin.role !== AdminRole.GESTOR_MODALIDADE) return;
    if (!titularId) {
      throw new ForbiddenException(
        'Você não tem permissão para acessar este documento.',
      );
    }
    const vinculo = await this.prisma.inscricao.findFirst({
      where: {
        userId: titularId,
        categoria: { modalidade: { coordenadorId: admin.id } },
      },
      select: { id: true },
    });
    if (!vinculo) {
      throw new ForbiddenException(
        'Você não tem permissão para acessar documentos fora das suas modalidades.',
      );
    }
  }

  private serializarParaAdmin(d: {
    id: string;
    status: DocumentoPessoaStatus;
    motivoRecusa: string | null;
    mimeType: string;
    nomeArquivo: string;
    updatedAt: Date;
    tipo: { nome: string };
    usuario: { nomeCompleto: string } | null;
    dependente: {
      nomeCompleto: string;
      responsavel: { nomeCompleto: string };
    } | null;
  }): DocumentoAnaliseAdmin {
    const atleta = d.dependente
      ? `${d.dependente.nomeCompleto} (dependente de ${d.dependente.responsavel.nomeCompleto})`
      : (d.usuario?.nomeCompleto ?? 'Participante');

    return {
      id: d.id,
      tipo: d.tipo.nome,
      atleta,
      status: d.status,
      motivoRecusa: d.motivoRecusa,
      mimeType: d.mimeType,
      nomeArquivo: d.nomeArquivo,
      enviadoEm: d.updatedAt.toISOString(),
    };
  }
}
