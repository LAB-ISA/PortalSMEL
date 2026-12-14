import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CORES_ONDA } from '@festival-de-verao/shared-types';
import type { GeneroCategoria, TipoModalidade } from '@festival-de-verao/shared-types';
import {
  AdminRole,
  GeneroCategoria as GeneroCategoriaDb,
  InscricaoStatus,
  Prisma,
} from '@prisma/client';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { STATUS_QUE_OCUPAM_VAGA } from '../common/constants/inscricao-vagas.constants';
import {
  categoriaExigeModoMenorPadrao,
  estaComInscricoesEfetivamenteAbertas,
} from '../common/utils/janela-inscricao.util';
import { gerarSlug } from '../common/utils/slug.util';
import {
  FilaEsperaService,
  InscricaoPromovidaResumo,
} from '../inscricoes/fila-espera.service';
import { PRAZO_DIAS } from '../inscricoes/inscricao-regras';
import {
  InscricaoAfetada,
  MudancaDocumentosService,
} from '../inscricoes/mudanca-documentos.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoriaDto } from './dtos/create-categoria.dto';
import { CreateCategoriasLoteDto } from './dtos/create-categorias-lote.dto';
import { CreateModalidadeDto } from './dtos/create-modalidade.dto';
import { UpdateCategoriaDto } from './dtos/update-categoria.dto';
import { UpdateModalidadeDto } from './dtos/update-modalidade.dto';

export interface CategoriaDisponibilidadeDto {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  genero: GeneroCategoria;
  atletasMin: number;
  atletasMax: number;
  limiteVagas: number;
  vagasOcupadas: number;
  vagasDisponiveis: number;
  totalListaEspera: number;
  entraEmListaDeEspera: boolean;
  idadeMinima: number | null;
  idadeMaxima: number | null;
  modoMenorPadrao: boolean;
  exigeDeclaracaoCategoria: boolean;
  dataHoraInicio: Date | null;
  inscricoesInicio: Date | null;
  inscricoesFim: Date | null;
  inscricoesAbertas: boolean;
}

export interface AtualizarCategoriaResponse extends CategoriaDisponibilidadeDto {
  inscricoesPromovidas: InscricaoPromovidaResumo[];
}

export interface ModalidadePublicaDto {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  local: string;
  dataResumo: string;
  horarioResumo: string;
  tipo: TipoModalidade;
  categorias: CategoriaDisponibilidadeDto[];
}

export interface ModalidadeAdminDto extends ModalidadePublicaDto {
  eventoId: string;
  /** AAAA-MM-DD. */
  dataProva: string | null;
  /** Slugs dos tipos de documento exigidos, na ordem. */
  documentos: string[];
  ativa: boolean;
  contatoNome: string | null;
  contatoWhatsapp: string | null;
  coordenadorId: string | null;
  coordenador: {
    id: string;
    nome: string;
    email: string;
    ativo: boolean;
  } | null;
}

const CATEGORIA_SELECT = {
  id: true,
  nome: true,
  slug: true,
  descricao: true,
  genero: true,
  atletasMin: true,
  atletasMax: true,
  limiteVagas: true,
  idadeMinima: true,
  idadeMaxima: true,
  exigeDeclaracaoCategoria: true,
  dataHoraInicio: true,
  inscricoesInicio: true,
  inscricoesFim: true,
  inscricoesAbertas: true,
  inscricoes: {
    where: {
      status: {
        not: InscricaoStatus.CANCELADA,
      },
    },
    select: {
      status: true,
    },
  },
};

const MODALIDADE_PUBLICA_SELECT = {
  id: true,
  nome: true,
  slug: true,
  descricao: true,
  local: true,
  dataResumo: true,
  horarioResumo: true,
  tipo: true,
  categorias: {
    orderBy: { nome: 'asc' as const },
    select: CATEGORIA_SELECT,
  },
};

const MODALIDADE_ADMIN_SELECT = {
  ...MODALIDADE_PUBLICA_SELECT,
  eventoId: true,
  dataProva: true,
  documentos: {
    orderBy: { ordem: 'asc' as const },
    select: { tipo: { select: { slug: true } } },
  },
  ativa: true,
  contatoNome: true,
  contatoWhatsapp: true,
  coordenadorId: true,
  coordenador: {
    select: {
      id: true,
      nome: true,
      email: true,
      ativo: true,
    },
  },
};

type CategoriaPrismaRow = {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  genero: GeneroCategoriaDb;
  atletasMin: number;
  atletasMax: number;
  limiteVagas: number;
  idadeMinima: number | null;
  idadeMaxima: number | null;
  exigeDeclaracaoCategoria: boolean;
  dataHoraInicio: Date | null;
  inscricoesInicio: Date | null;
  inscricoesFim: Date | null;
  inscricoesAbertas: boolean;
  inscricoes: Array<{ status: InscricaoStatus }>;
};

type ModalidadePublicaPrismaRow = {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  local: string;
  dataResumo: string;
  horarioResumo: string;
  tipo: string;
  categorias: CategoriaPrismaRow[];
};

type ModalidadeAdminPrismaRow = ModalidadePublicaPrismaRow & {
  eventoId: string;
  dataProva: Date | null;
  documentos: Array<{ tipo: { slug: string } }>;
  ativa: boolean;
  contatoNome: string | null;
  contatoWhatsapp: string | null;
  coordenadorId: string | null;
  coordenador: {
    id: string;
    nome: string;
    email: string;
    ativo: boolean;
  } | null;
};

function parseDataOpcional(
  valor: string | null | undefined,
  campo: string,
): Date | null | undefined {
  if (valor === undefined) {
    return undefined;
  }
  if (valor === null) {
    return null;
  }
  const parsed = new Date(valor);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`${campo} deve ser uma data válida.`);
  }
  return parsed;
}

const MSG_MODALIDADE_REPETIDA =
  'Já existe uma modalidade com este nome neste evento.';

/** Data de dia (AAAA-MM-DD) para coluna `@db.Date`. */
function parseDia(valor: string): Date {
  return new Date(`${valor}T00:00:00.000Z`);
}

function generoDb(genero: GeneroCategoria): GeneroCategoriaDb {
  return genero.toUpperCase() as GeneroCategoriaDb;
}

function normalizarTextoObrigatorio(
  valor: string,
  campo: string,
  minLength = 2,
): string {
  const limpo = valor.trim();
  if (limpo.length < minLength) {
    throw new BadRequestException(
      `${campo} deve ter pelo menos ${minLength} caracteres.`,
    );
  }
  return limpo;
}

function normalizarTextoOpcional(
  valor: string | null | undefined,
): string | null | undefined {
  if (valor === undefined) {
    return undefined;
  }
  if (valor === null) {
    return null;
  }
  const limpo = valor.trim();
  return limpo.length > 0 ? limpo : null;
}

/** Pergunta que o painel mostra antes de pedir um documento novo a quem já está inscrito. */
function textoConfirmacaoDocumentos(afetadas: InscricaoAfetada[]): string {
  const documentos = [...new Set(afetadas.flatMap((a) => a.faltando))].join(', ');
  const n = afetadas.length;
  const confirmadas = afetadas.filter((a) => a.anterior === InscricaoStatus.CONFIRMADA).length;
  const quantas = n === 1 ? '1 inscrição já feita' : `${n} inscrições já feitas`;
  const voltam =
    confirmadas === 0
      ? ''
      : confirmadas === n
        ? n === 1
          ? ' (ela estava confirmada e volta para "faltam documentos")'
          : ' (todas estavam confirmadas e voltam para "faltam documentos")'
        : ` (${confirmadas} ${confirmadas === 1 ? 'delas estava confirmada e volta' : 'delas estavam confirmadas e voltam'} para "faltam documentos")`;
  return (
    `Esta mudança pede ${documentos} a ${quantas}${voltam}. ` +
    `Cada responsável recebe um e-mail e tem ${PRAZO_DIAS} dias para enviar; sem o documento, a inscrição é cancelada.`
  );
}

@Injectable()
export class ModalidadesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly filaEsperaService: FilaEsperaService,
    private readonly mudancaDocumentos: MudancaDocumentosService,
    private readonly imagens: ImagensPublicasService,
  ) {}

  /**
   * Troca a foto de capa (admin ou o gestor que coordena a modalidade). Salva a nova antes de gravar e só apaga a
   * antiga depois; se o banco falhar, apaga a nova e a antiga continua valendo.
   */
  async trocarImagem(
    id: string,
    arquivo: { buffer: Buffer } | undefined,
    descricao: string,
    admin: AuthenticatedAdmin,
  ): Promise<{ imagem: string | null; imagemDescricao: string }> {
    const atual = await this.prisma.modalidade.findUnique({
      where: { id },
      select: { id: true, imagem: true, coordenadorId: true },
    });
    if (!atual || !this.podeGerir(admin, atual.coordenadorId)) {
      throw new NotFoundException('Modalidade não encontrada.');
    }
    if (!arquivo?.buffer?.length) {
      throw new BadRequestException('Envie a foto no campo "arquivo".');
    }
    const imagemDescricao = (descricao ?? '').trim();
    if (!imagemDescricao) throw new BadRequestException('Descreva a foto (texto alternativo).');

    const nova = await this.imagens.salvar(arquivo.buffer);
    try {
      await this.prisma.modalidade.update({ where: { id }, data: { imagem: nova, imagemDescricao } });
    } catch (erro) {
      await this.imagens.excluir(nova);
      throw erro;
    }
    await this.imagens.excluir(atual.imagem);
    return { imagem: this.imagens.url(nova), imagemDescricao };
  }

  /** Tira a foto enviada pelo painel: o site volta para a foto do código (ou a cor da modalidade). */
  async removerImagem(id: string, admin: AuthenticatedAdmin): Promise<void> {
    const atual = await this.prisma.modalidade.findUnique({
      where: { id },
      select: { id: true, imagem: true, coordenadorId: true },
    });
    if (!atual || !this.podeGerir(admin, atual.coordenadorId)) {
      throw new NotFoundException('Modalidade não encontrada.');
    }
    await this.prisma.modalidade.update({ where: { id }, data: { imagem: null, imagemDescricao: null } });
    await this.imagens.excluir(atual.imagem);
  }

  async listarAdmin(
    admin: AuthenticatedAdmin,
    eventoSlug?: string,
  ): Promise<ModalidadeAdminDto[]> {
    const where: Prisma.ModalidadeWhereInput =
      admin.role === AdminRole.GESTOR_MODALIDADE
        ? { coordenadorId: admin.id }
        : {};
    if (eventoSlug) {
      where.evento = { slug: eventoSlug };
    }

    const modalidades = await this.prisma.modalidade.findMany({
      where,
      orderBy: { nome: 'asc' },
      select: MODALIDADE_ADMIN_SELECT,
    });

    const agora = new Date();
    return modalidades.map((mod) => this.mapearModalidadeAdmin(mod, agora));
  }

  async criarModalidade(dto: CreateModalidadeDto): Promise<ModalidadeAdminDto> {
    const nome = normalizarTextoObrigatorio(dto.nome, 'Nome da modalidade');
    const local = normalizarTextoObrigatorio(dto.local, 'Local');
    const dataResumo = normalizarTextoObrigatorio(
      dto.dataResumo,
      'Resumo de data',
    );
    const horarioResumo = normalizarTextoObrigatorio(
      dto.horarioResumo,
      'Resumo de horário',
    );
    const slug = gerarSlug(nome, 120);

    const evento = await this.prisma.evento.findUnique({
      where: { id: dto.eventoId },
      select: { id: true },
    });
    if (!evento) {
      throw new NotFoundException('Evento não encontrado.');
    }

    const repetida = await this.prisma.modalidade.findUnique({
      where: { eventoId_slug: { eventoId: evento.id, slug } },
      select: { id: true },
    });
    if (repetida) {
      throw new ConflictException(MSG_MODALIDADE_REPETIDA);
    }

    const coordenadorId = dto.coordenadorId ?? null;
    if (coordenadorId) {
      await this.validarCoordenadorGestorAtivo(coordenadorId);
    }
    const documentos = dto.documentos
      ? await this.documentosExigidos(dto.documentos)
      : [];

    // Aparência padrão: a próxima cor de onda em rodízio, ícone "bola" e sem pictograma. Depois o painel troca.
    const quantidade = await this.prisma.modalidade.count({
      where: { eventoId: evento.id },
    });

    try {
      const criada = await this.prisma.modalidade.create({
        data: {
          eventoId: evento.id,
          cor: CORES_ONDA[quantidade % CORES_ONDA.length],
          icone: 'bola',
          pictograma: null,
          tipo: dto.tipo ?? 'competicao',
          nome,
          slug,
          descricao: normalizarTextoOpcional(dto.descricao) ?? null,
          local,
          dataResumo,
          horarioResumo,
          dataProva: dto.dataProva ? parseDia(dto.dataProva) : null,
          contatoNome: normalizarTextoOpcional(dto.contatoNome) ?? null,
          contatoWhatsapp: normalizarTextoOpcional(dto.contatoWhatsapp) ?? null,
          coordenadorId,
          ...(documentos.length > 0 && { documentos: { create: documentos } }),
        },
        select: MODALIDADE_ADMIN_SELECT,
      });

      return this.mapearModalidadeAdmin(criada, new Date());
    } catch (error) {
      this.tratarErroUnicidade(error, MSG_MODALIDADE_REPETIDA);
      throw error;
    }
  }

  async atualizarModalidade(
    id: string,
    dto: UpdateModalidadeDto,
    admin: AuthenticatedAdmin,
  ): Promise<ModalidadeAdminDto> {
    const existente = await this.prisma.modalidade.findUnique({
      where: { id },
      select: { id: true, coordenadorId: true, documentos: { select: { tipoId: true } } },
    });

    if (!existente || !this.podeGerir(admin, existente.coordenadorId)) {
      throw new NotFoundException('Modalidade não encontrada.');
    }
    if (dto.coordenadorId !== undefined && admin.role !== AdminRole.ADMIN) {
      throw new ForbiddenException(
        'Só a administração geral troca o coordenador da modalidade.',
      );
    }

    const data: Prisma.ModalidadeUpdateInput = {};

    if (dto.nome !== undefined) {
      data.nome = normalizarTextoObrigatorio(dto.nome, 'Nome da modalidade');
    }
    if (dto.descricao !== undefined) {
      data.descricao = normalizarTextoOpcional(dto.descricao);
    }
    if (dto.local !== undefined) {
      data.local = normalizarTextoObrigatorio(dto.local, 'Local');
    }
    if (dto.dataResumo !== undefined) {
      data.dataResumo = normalizarTextoObrigatorio(
        dto.dataResumo,
        'Resumo de data',
      );
    }
    if (dto.horarioResumo !== undefined) {
      data.horarioResumo = normalizarTextoObrigatorio(
        dto.horarioResumo,
        'Resumo de horário',
      );
    }
    if (dto.contatoNome !== undefined) {
      data.contatoNome = normalizarTextoOpcional(dto.contatoNome);
    }
    if (dto.contatoWhatsapp !== undefined) {
      data.contatoWhatsapp = normalizarTextoOpcional(dto.contatoWhatsapp);
    }
    if (dto.dataProva !== undefined) {
      data.dataProva = dto.dataProva === null ? null : parseDia(dto.dataProva);
    }
    if (dto.tipo !== undefined) {
      data.tipo = dto.tipo;
    }
    if (dto.cor !== undefined) data.cor = dto.cor;
    if (dto.icone !== undefined) data.icone = dto.icone;
    if (dto.pictograma !== undefined) data.pictograma = dto.pictograma;
    let documentosNovos: Array<{ tipoId: string; ordem: number }> | null = null;
    if (dto.documentos !== undefined) {
      documentosNovos = await this.documentosExigidos(dto.documentos);
      data.documentos = { deleteMany: {}, create: documentosNovos };
    }
    if (dto.coordenadorId !== undefined) {
      if (dto.coordenadorId === null) {
        data.coordenador = { disconnect: true };
      } else {
        await this.validarCoordenadorGestorAtivo(dto.coordenadorId);
        data.coordenador = { connect: { id: dto.coordenadorId } };
      }
    }

    try {
      if (!documentosNovos) {
        const atualizada = await this.prisma.modalidade.update({
          where: { id },
          data,
          select: MODALIDADE_ADMIN_SELECT,
        });
        return this.mapearModalidadeAdmin(atualizada, new Date());
      }

      // A lista nova vale na hora para quem já está inscrito: grava e recalcula juntos (ou nada muda).
      const antes = new Set((existente.documentos ?? []).map((d) => d.tipoId));
      const adicionados = documentosNovos
        .map((d) => d.tipoId)
        .filter((t) => !antes.has(t));
      const mudouLista =
        adicionados.length > 0 || antes.size !== documentosNovos.length;
      const agora = new Date();
      const { atualizada, afetadas } = await this.prisma.$transaction(
        async (tx) => {
          const atualizada = await tx.modalidade.update({
            where: { id },
            data,
            select: MODALIDADE_ADMIN_SELECT,
          });
          const afetadas = mudouLista
            ? await this.mudancaDocumentos.recalcularModalidade(
                tx,
                id,
                adicionados,
                agora,
              )
            : [];
          if (afetadas.length > 0 && dto.confirmarDocumentos !== true) {
            throw new ConflictException({
              codigo: 'CONFIRMAR_DOCUMENTOS',
              message: textoConfirmacaoDocumentos(afetadas),
            });
          }
          return { atualizada, afetadas };
        },
        { timeout: 60_000, maxWait: 10_000 },
      );
      if (mudouLista) await this.mudancaDocumentos.avisar(afetadas);
      return this.mapearModalidadeAdmin(atualizada, agora);
    } catch (error) {
      this.tratarErroUnicidade(error, MSG_MODALIDADE_REPETIDA);
      throw error;
    }
  }

  async criarCategoria(
    modalidadeId: string,
    dto: CreateCategoriaDto,
    admin: AuthenticatedAdmin,
  ): Promise<CategoriaDisponibilidadeDto> {
    const modalidade = await this.prisma.modalidade.findUnique({
      where: { id: modalidadeId },
      select: { id: true, slug: true, coordenadorId: true },
    });

    if (!modalidade || !this.podeGerir(admin, modalidade.coordenadorId)) {
      throw new NotFoundException('Modalidade não encontrada.');
    }

    const nome = normalizarTextoObrigatorio(dto.nome, 'Nome da categoria');
    const data = this.dadosNovaCategoria(modalidade, dto, nome);

    try {
      const criada = await this.prisma.categoria.create({ data, select: CATEGORIA_SELECT });

      return this.mapearCategoria(criada, new Date());
    } catch (error) {
      this.tratarErroUnicidade(
        error,
        'Já existe uma categoria cadastrada com este nome ou slug.',
      );
      throw error;
    }
  }

  /** Várias categorias com os mesmos ajustes numa transação: ou nascem todas, ou nenhuma. */
  async criarCategoriasEmLote(
    modalidadeId: string,
    dto: CreateCategoriasLoteDto,
    admin: AuthenticatedAdmin,
  ): Promise<CategoriaDisponibilidadeDto[]> {
    const modalidade = await this.prisma.modalidade.findUnique({
      where: { id: modalidadeId },
      select: { id: true, slug: true, coordenadorId: true },
    });
    if (!modalidade || !this.podeGerir(admin, modalidade.coordenadorId)) {
      throw new NotFoundException('Modalidade não encontrada.');
    }

    const nomes = dto.nomes.map((n) => normalizarTextoObrigatorio(n.replace(/\s+/g, ' '), 'Nome da categoria'));
    const vistos = new Set<string>();
    for (const nome of nomes) {
      const chave = nome.toLocaleLowerCase('pt-BR');
      if (vistos.has(chave)) throw new BadRequestException(`O nome "${chave}" aparece mais de uma vez na lista.`);
      vistos.add(chave);
    }
    // Valida os ajustes (iguais para todas) antes de abrir a transação.
    const dados = nomes.map((nome) => ({ nome, data: this.dadosNovaCategoria(modalidade, dto, nome) }));

    const criadas = await this.prisma.$transaction(async (tx) => {
      const lista = [];
      for (const { nome, data } of dados) {
        try {
          lista.push(await tx.categoria.create({ data, select: CATEGORIA_SELECT }));
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            throw new ConflictException(`Já existe a categoria "${nome}" nesta modalidade. Nenhuma categoria foi criada.`);
          }
          throw error;
        }
      }
      return lista;
    });
    const agora = new Date();
    return criadas.map((c) => this.mapearCategoria(c, agora));
  }

  /** Dados de uma categoria nova (validados), comuns à criação de uma e à de várias. */
  private dadosNovaCategoria(
    modalidade: { id: string; slug: string },
    dto: Omit<CreateCategoriaDto, 'nome'>,
    nome: string,
  ) {
    const idadeMinima = dto.idadeMinima ?? null;
    const idadeMaxima = dto.idadeMaxima ?? null;
    this.validarFaixaEtaria(idadeMinima, idadeMaxima);
    this.validarFaixaAtletas(dto.atletasMin, dto.atletasMax);

    const dataHoraInicio = parseDataOpcional(dto.dataHoraInicio, 'dataHoraInicio') ?? null;
    const inscricoesInicio = parseDataOpcional(dto.inscricoesInicio, 'inscricoesInicio') ?? null;
    const inscricoesFim = parseDataOpcional(dto.inscricoesFim, 'inscricoesFim') ?? null;
    this.validarJanelaInscricoes(inscricoesInicio, inscricoesFim);

    return {
      modalidadeId: modalidade.id,
      nome,
      slug: gerarSlug(`${modalidade.slug}-${nome}`, 180),
      descricao: normalizarTextoOpcional(dto.descricao) ?? null,
      genero: generoDb(dto.genero),
      atletasMin: dto.atletasMin,
      atletasMax: dto.atletasMax,
      limiteVagas: dto.limiteVagas,
      idadeMinima,
      idadeMaxima,
      exigeDeclaracaoCategoria: dto.exigeDeclaracaoCategoria ?? true,
      dataHoraInicio,
      inscricoesInicio,
      inscricoesFim,
      inscricoesAbertas: dto.inscricoesAbertas ?? true,
    };
  }

  async atualizarCategoria(
    id: string,
    dto: UpdateCategoriaDto,
    admin: AuthenticatedAdmin,
  ): Promise<AtualizarCategoriaResponse> {
    const referencia = await this.buscarCategoriaGerida(id, admin);

    try {
      const resultado = await this.prisma.$transaction(async (tx) => {
        // Mesma ordem fixa Modalidade -> Categoria de InscricoesService para evitar deadlock AB-BA
        await tx.$queryRaw`SELECT id FROM modalidades WHERE id = ${referencia.modalidadeId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM categorias WHERE id = ${id} FOR UPDATE`;

        const atual = await tx.categoria.findUnique({
          where: { id },
          select: {
            id: true,
            atletasMin: true,
            atletasMax: true,
            limiteVagas: true,
            idadeMinima: true,
            idadeMaxima: true,
            inscricoesInicio: true,
            inscricoesFim: true,
          },
        });

        if (!atual) {
          throw new NotFoundException('Categoria não encontrada.');
        }

        const data: Prisma.CategoriaUpdateInput = {};

        if (dto.nome !== undefined) {
          data.nome = normalizarTextoObrigatorio(dto.nome, 'Nome da categoria');
        }
        if (dto.descricao !== undefined) {
          data.descricao = normalizarTextoOpcional(dto.descricao);
        }
        if (dto.genero !== undefined) {
          data.genero = generoDb(dto.genero);
        }

        const idadeMinFinal =
          dto.idadeMinima !== undefined ? dto.idadeMinima : atual.idadeMinima;
        const idadeMaxFinal =
          dto.idadeMaxima !== undefined ? dto.idadeMaxima : atual.idadeMaxima;
        this.validarFaixaEtaria(idadeMinFinal, idadeMaxFinal);

        if (dto.idadeMinima !== undefined) {
          data.idadeMinima = dto.idadeMinima;
        }
        if (dto.idadeMaxima !== undefined) {
          data.idadeMaxima = dto.idadeMaxima;
        }

        const dataHoraInicio = parseDataOpcional(
          dto.dataHoraInicio,
          'dataHoraInicio',
        );
        if (dataHoraInicio !== undefined) {
          data.dataHoraInicio = dataHoraInicio;
        }

        const inscricoesInicioParsed = parseDataOpcional(
          dto.inscricoesInicio,
          'inscricoesInicio',
        );
        const inscricoesFimParsed = parseDataOpcional(
          dto.inscricoesFim,
          'inscricoesFim',
        );
        const inicioFinal =
          inscricoesInicioParsed !== undefined
            ? inscricoesInicioParsed
            : atual.inscricoesInicio;
        const fimFinal =
          inscricoesFimParsed !== undefined
            ? inscricoesFimParsed
            : atual.inscricoesFim;
        this.validarJanelaInscricoes(inicioFinal, fimFinal);

        if (inscricoesInicioParsed !== undefined) {
          data.inscricoesInicio = inscricoesInicioParsed;
        }
        if (inscricoesFimParsed !== undefined) {
          data.inscricoesFim = inscricoesFimParsed;
        }
        if (dto.exigeDeclaracaoCategoria !== undefined) {
          data.exigeDeclaracaoCategoria = dto.exigeDeclaracaoCategoria;
        }
        if (dto.inscricoesAbertas !== undefined) {
          data.inscricoesAbertas = dto.inscricoesAbertas;
        }

        const atletasMinFinal = dto.atletasMin ?? atual.atletasMin;
        const atletasMaxFinal = dto.atletasMax ?? atual.atletasMax;
        this.validarFaixaAtletas(atletasMinFinal, atletasMaxFinal);

        if (
          atletasMinFinal !== atual.atletasMin ||
          atletasMaxFinal !== atual.atletasMax
        ) {
          const totalInscricoes = await tx.inscricao.count({
            where: { categoriaId: id },
          });
          if (totalInscricoes > 0) {
            throw new ConflictException(
              'Não é possível alterar o número de atletas porque já existem inscrições registradas nesta categoria.',
            );
          }
          data.atletasMin = atletasMinFinal;
          data.atletasMax = atletasMaxFinal;
        }

        let capacidadeParaPromover = 0;

        if (dto.limiteVagas !== undefined) {
          data.limiteVagas = dto.limiteVagas;

          if (dto.limiteVagas < atual.limiteVagas) {
            // Vaga já ocupada não some: com 10 inscritos, o mínimo é 10 vagas.
            const vagasOcupadas = await tx.inscricao.count({
              where: {
                categoriaId: id,
                status: { in: STATUS_QUE_OCUPAM_VAGA },
              },
            });
            if (dto.limiteVagas < vagasOcupadas) {
              throw new ConflictException(
                `Esta categoria já tem ${vagasOcupadas} inscritos. O número de vagas não pode ser menor que isso.`,
              );
            }
          }

          if (dto.limiteVagas > atual.limiteVagas) {
            const [vagasOcupadasAtuais, totalNaFila] = await Promise.all([
              tx.inscricao.count({
                where: {
                  categoriaId: id,
                  status: { in: STATUS_QUE_OCUPAM_VAGA },
                },
              }),
              tx.inscricao.count({
                where: {
                  categoriaId: id,
                  status: InscricaoStatus.LISTA_ESPERA,
                },
              }),
            ]);

            const capacidadeRealAberta = Math.max(
              0,
              dto.limiteVagas - vagasOcupadasAtuais,
            );

            if (capacidadeRealAberta > 0 && totalNaFila > 0) {
              if (dto.confirmarPromocaoFila !== true) {
                throw new ConflictException({
                  code: 'FILA_ESPERA_PROMOCAO_PENDENTE',
                  message:
                    'Há inscritos na lista de espera que serão promovidos automaticamente ao aumentar as vagas. Confirme para continuar.',
                  vagasAdicionais: capacidadeRealAberta,
                  totalNaFila,
                  seraoPromovidos: Math.min(capacidadeRealAberta, totalNaFila),
                });
              }

              capacidadeParaPromover = capacidadeRealAberta;
            }
          }
        }

        await tx.categoria.update({
          where: { id },
          data,
        });

        const inscricoesPromovidas =
          capacidadeParaPromover > 0
            ? await this.filaEsperaService.promoverProximos(
                tx,
                id,
                capacidadeParaPromover,
              )
            : [];

        const atualizada = await tx.categoria.findUniqueOrThrow({
          where: { id },
          select: CATEGORIA_SELECT,
        });

        return {
          ...this.mapearCategoria(atualizada, new Date()),
          inscricoesPromovidas,
        };
      });
      // Quem saiu da fila recebe o aviso de vaga liberada (depois de gravar).
      await this.filaEsperaService.avisarPromovidos(resultado.inscricoesPromovidas);
      return resultado;
    } catch (error) {
      this.tratarErroUnicidade(
        error,
        'Já existe uma categoria cadastrada com este nome ou slug.',
      );
      throw error;
    }
  }

  /** Só apaga categoria sem nenhuma inscrição, de qualquer status. */
  async removerCategoria(id: string, admin: AuthenticatedAdmin): Promise<void> {
    const referencia = await this.buscarCategoriaGerida(id, admin);
    const conflito = new ConflictException(
      'Esta categoria já tem inscrições e não pode ser removida. Feche as inscrições dela.',
    );

    try {
      await this.prisma.$transaction(async (tx) => {
        // Mesma ordem de travas da inscrição: nenhuma entra entre a contagem e o delete.
        await tx.$queryRaw`SELECT id FROM modalidades WHERE id = ${referencia.modalidadeId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM categorias WHERE id = ${id} FOR UPDATE`;

        const inscricoes = await tx.inscricao.count({
          where: { categoriaId: id },
        });
        if (inscricoes > 0) {
          throw conflito;
        }
        await tx.categoria.delete({ where: { id } });
      });
    } catch (error) {
      // Inscricao -> Categoria é Restrict: se ainda assim houver, o banco recusa.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw conflito;
      }
      throw error;
    }
  }

  /** ADMIN gere tudo; GESTOR_MODALIDADE só o que coordena. */
  private podeGerir(
    admin: AuthenticatedAdmin,
    coordenadorId: string | null,
  ): boolean {
    return admin.role === AdminRole.ADMIN || coordenadorId === admin.id;
  }

  /** Categoria fora do alcance do gestor responde como inexistente (404). */
  private async buscarCategoriaGerida(
    id: string,
    admin: AuthenticatedAdmin,
  ): Promise<{ id: string; modalidadeId: string }> {
    const categoria = await this.prisma.categoria.findUnique({
      where: { id },
      select: {
        id: true,
        modalidadeId: true,
        modalidade: { select: { coordenadorId: true } },
      },
    });
    if (
      !categoria ||
      !this.podeGerir(admin, categoria.modalidade.coordenadorId)
    ) {
      throw new NotFoundException('Categoria não encontrada.');
    }
    return { id: categoria.id, modalidadeId: categoria.modalidadeId };
  }

  /** Converte slugs de TipoDocumento ativos em vínculos, na ordem enviada. */
  private async documentosExigidos(
    slugs: string[],
  ): Promise<Array<{ tipoId: string; ordem: number }>> {
    if (slugs.length === 0) return [];
    const tipos = await this.prisma.tipoDocumento.findMany({
      where: { slug: { in: slugs }, ativo: true },
      select: { id: true, slug: true },
    });
    const porSlug = new Map(tipos.map((t) => [t.slug, t.id]));
    return slugs.map((slug, ordem) => {
      const tipoId = porSlug.get(slug);
      if (!tipoId) {
        throw new BadRequestException(
          `Tipo de documento desconhecido: ${slug}.`,
        );
      }
      return { tipoId, ordem };
    });
  }

  private async validarCoordenadorGestorAtivo(
    coordenadorId: string,
  ): Promise<void> {
    const gestor = await this.prisma.adminUser.findUnique({
      where: { id: coordenadorId },
      select: {
        id: true,
        role: true,
        ativo: true,
      },
    });

    if (
      !gestor ||
      gestor.role !== AdminRole.GESTOR_MODALIDADE ||
      !gestor.ativo
    ) {
      throw new BadRequestException(
        'Coordenador inválido. Selecione um gestor de modalidade ativo.',
      );
    }
  }

  private validarFaixaEtaria(
    idadeMinima: number | null,
    idadeMaxima: number | null,
  ): void {
    if (
      idadeMinima !== null &&
      idadeMaxima !== null &&
      idadeMinima > idadeMaxima
    ) {
      throw new BadRequestException(
        'A idade mínima não pode ser maior que a idade máxima.',
      );
    }
  }

  private validarFaixaAtletas(atletasMin: number, atletasMax: number): void {
    if (atletasMin > atletasMax) {
      throw new BadRequestException(
        'O mínimo de atletas não pode passar do máximo.',
      );
    }
  }

  private validarJanelaInscricoes(
    inscricoesInicio: Date | null,
    inscricoesFim: Date | null,
  ): void {
    if (
      inscricoesInicio !== null &&
      inscricoesFim !== null &&
      inscricoesInicio >= inscricoesFim
    ) {
      throw new BadRequestException(
        'A data de início das inscrições deve ser anterior à data de término.',
      );
    }
  }

  private tratarErroUnicidade(error: unknown, mensagem: string): void {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(mensagem);
    }
  }

  private mapearCategoria(
    cat: CategoriaPrismaRow,
    agora: Date,
  ): CategoriaDisponibilidadeDto {
    const statusOcupamSet = new Set<InscricaoStatus>(STATUS_QUE_OCUPAM_VAGA);
    let vagasOcupadas = 0;
    let totalListaEspera = 0;

    for (const insc of cat.inscricoes) {
      if (statusOcupamSet.has(insc.status)) {
        vagasOcupadas += 1;
      } else if (insc.status === InscricaoStatus.LISTA_ESPERA) {
        totalListaEspera += 1;
      }
    }

    const vagasDisponiveis = Math.max(0, cat.limiteVagas - vagasOcupadas);
    const abertasAgora = estaComInscricoesEfetivamenteAbertas(cat, agora);

    return {
      id: cat.id,
      nome: cat.nome,
      slug: cat.slug,
      descricao: cat.descricao,
      genero: cat.genero.toLowerCase() as GeneroCategoria,
      atletasMin: cat.atletasMin,
      atletasMax: cat.atletasMax,
      limiteVagas: cat.limiteVagas,
      vagasOcupadas,
      vagasDisponiveis,
      totalListaEspera,
      entraEmListaDeEspera: abertasAgora && vagasDisponiveis === 0,
      idadeMinima: cat.idadeMinima,
      idadeMaxima: cat.idadeMaxima,
      modoMenorPadrao: categoriaExigeModoMenorPadrao(cat.idadeMaxima),
      exigeDeclaracaoCategoria: cat.exigeDeclaracaoCategoria,
      dataHoraInicio: cat.dataHoraInicio,
      inscricoesInicio: cat.inscricoesInicio,
      inscricoesFim: cat.inscricoesFim,
      inscricoesAbertas: abertasAgora,
    };
  }

  private mapearModalidadePublica(
    modalidade: ModalidadePublicaPrismaRow,
    agora: Date,
  ): ModalidadePublicaDto {
    return {
      id: modalidade.id,
      nome: modalidade.nome,
      slug: modalidade.slug,
      descricao: modalidade.descricao,
      local: modalidade.local,
      dataResumo: modalidade.dataResumo,
      horarioResumo: modalidade.horarioResumo,
      tipo: modalidade.tipo as TipoModalidade,
      categorias: modalidade.categorias.map((cat) =>
        this.mapearCategoria(cat, agora),
      ),
    };
  }

  private mapearModalidadeAdmin(
    modalidade: ModalidadeAdminPrismaRow,
    agora: Date,
  ): ModalidadeAdminDto {
    return {
      ...this.mapearModalidadePublica(modalidade, agora),
      eventoId: modalidade.eventoId,
      dataProva: modalidade.dataProva
        ? modalidade.dataProva.toISOString().slice(0, 10)
        : null,
      documentos: modalidade.documentos.map((d) => d.tipo.slug),
      ativa: modalidade.ativa,
      contatoNome: modalidade.contatoNome,
      contatoWhatsapp: modalidade.contatoWhatsapp,
      coordenadorId: modalidade.coordenadorId,
      coordenador: modalidade.coordenador,
    };
  }
}
