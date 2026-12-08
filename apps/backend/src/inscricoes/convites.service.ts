import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  AutorizacaoResumo,
  ConviteResumo,
  MensagemApi,
} from '@festival-de-verao/shared-types';
import { limparCpf, validarCpf } from '../common/utils/cpf.util';
import {
  calcularIdadeExataEmData,
  parseDataNascimentoUtc,
} from '../common/utils/idade.util';
import {
  ArquivoRecebido,
  DocumentosPessoaService,
} from '../documentos-pessoa/documentos-pessoa.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from '../users/dtos/create-user.dto';
import { UsersService } from '../users/users.service';
import { AutorizarDto } from './dtos/autorizar.dto';
import {
  anoReferencia,
  donoChaveDoIntegrante,
  estaAtiva,
  formatoDaCategoria,
  InscricaoCompleta,
  InscricaoEstadoService,
  prova,
  tiposExigidos,
} from './inscricao-estado.service';
import { cabeNaCategoria, documentosExigidos } from './inscricao-regras';
import { hashToken, InscricoesService } from './inscricoes.service';
import { inscricaoVencida } from './prazos.service';

/** Pessoa que vai entrar pelo link (conta existente ou recém-criada). */
interface Entrante {
  id: string;
  nomeCompleto: string;
  cpf: string;
  dataNascimento: Date;
}

const LINK_INVALIDO = 'Este convite não existe mais. Peça um link novo a quem fez a inscrição.';

/**
 * Link de convite da equipe (como um plano família: quem tem o link e uma conta entra) e autorização do responsável
 * legal de um menor (link por e-mail, sem conta).
 */
@Injectable()
export class ConvitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly estado: InscricaoEstadoService,
    private readonly inscricoes: InscricoesService,
    private readonly usuarios: UsersService,
    private readonly documentos: DocumentosPessoaService,
    private readonly mail: MailService,
  ) {}

  // ---------- link da equipe ----------

  async resumoConvite(token: string): Promise<ConviteResumo> {
    const i = await this.inscricaoDoConvite(this.prisma, token);
    const c = i.categoria;
    return {
      responsavel: i.user.nomeCompleto,
      ...(i.nomeEquipe ? { equipe: i.nomeEquipe } : {}),
      prova: prova(c),
      data: c.modalidade.dataResumo,
      local: c.modalidade.local,
      membros: i.integrantes.map((m) => m.nomeCompleto),
      vagasRestantes: Math.max(0, c.atletasMax - i.integrantes.length),
      atletasMin: c.atletasMin,
      atletasMax: c.atletasMax,
      idadeMinima: c.idadeMinima,
      idadeMaxima: c.idadeMaxima,
    };
  }

  /** Quem já tem conta entra na equipe. */
  async entrar(usuarioId: string, token: string, camiseta?: string): Promise<{ inscricaoId: string }> {
    const usuario = await this.prisma.user.findUnique({
      where: { id: usuarioId },
      select: { id: true, nomeCompleto: true, cpf: true, dataNascimento: true },
    });
    if (!usuario) throw new NotFoundException('Conta não encontrada.');
    const inscricaoId = await this.juntar(token, usuario, camiseta);
    return { inscricaoId };
  }

  /**
   * Quem ainda não tem conta cria a conta pelo próprio convite e já entra na equipe. Tudo é conferido antes de criar a
   * conta; se outra pessoa ocupar a última vaga entre a conferência e a entrada, a conta fica criada e a mensagem diz.
   */
  async cadastrarEEntrar(token: string, dto: CreateUserDto, camiseta?: string): Promise<MensagemApi> {
    if (!validarCpf(dto.cpf)) throw new BadRequestException('Informe um CPF válido.');
    const previa: Entrante = {
      id: '',
      nomeCompleto: dto.nomeCompleto.trim(),
      cpf: limparCpf(dto.cpf),
      dataNascimento: parseDataNascimentoUtc(dto.dataNascimento),
    };
    const inscricao = await this.inscricaoDoConvite(this.prisma, token);
    await this.conferirEntrada(this.prisma, inscricao, previa);

    const conta = await this.usuarios.criarConta(dto);
    try {
      await this.juntar(token, conta, camiseta);
    } catch (erro) {
      if (erro instanceof BadRequestException || erro instanceof ConflictException || erro instanceof GoneException) {
        throw new ConflictException(
          `Sua conta foi criada, mas não deu para entrar na equipe: ${(erro as Error).message}`,
        );
      }
      throw erro;
    }
    return {
      message: 'Você está na equipe! Enviamos um link para o seu e-mail: confirme para poder entrar no site.',
    };
  }

  private async juntar(token: string, pessoa: Entrante, camiseta?: string): Promise<string> {
    const agora = new Date();
    let aviso: Parameters<MailService['avisar']>[0] | null = null;
    const inscricaoId = await this.prisma.$transaction(async (tx) => {
      const ref = await this.inscricaoDoConvite(tx, token);
      // Trava a categoria (a conferência de CPF repetido vale para a categoria toda) e a inscrição, e depois confere de
      // novo o link: entre a primeira leitura e a trava, o convite pode ter sido trocado ou a inscrição cancelada.
      await this.estado.travarCategoria(tx, ref.categoria.id);
      await this.estado.travarInscricao(tx, ref.id);
      const inscricao = await this.inscricaoDoConvite(tx, token);
      if (inscricao.id !== ref.id) throw new NotFoundException(LINK_INVALIDO);
      await this.conferirEntrada(tx, inscricao, pessoa);
      const ordem = Math.max(0, ...inscricao.integrantes.map((i) => i.ordem)) + 1;
      await tx.integranteInscricao.create({
        data: {
          inscricaoId: inscricao.id,
          ordem,
          situacao: 'CONFIRMADO',
          userId: pessoa.id,
          nomeCompleto: pessoa.nomeCompleto,
          cpf: pessoa.cpf,
          dataNascimento: pessoa.dataNascimento,
          camiseta: camiseta ?? null,
        },
      });
      await this.estado.registrar(tx, inscricao.id, 'entrou', `${pessoa.nomeCompleto} entrou pelo link de convite`);
      await this.estado.recalcular(tx, inscricao.id, agora);
      aviso = {
        para: inscricao.user.email,
        nome: inscricao.user.nomeCompleto,
        assunto: `${pessoa.nomeCompleto} entrou na sua equipe`,
        paragrafos: [
          `${pessoa.nomeCompleto} entrou pelo link de convite na inscrição ${inscricao.protocolo} (${prova(inscricao.categoria)}).`,
        ],
        caminho: `/minha-conta/inscricoes/${inscricao.id}`,
        rotuloLink: 'Ver a inscrição',
      };
      return inscricao.id;
    });
    if (aviso) await this.mail.avisar(aviso);
    return inscricaoId;
  }

  private async conferirEntrada(
    tx: Prisma.TransactionClient | PrismaService,
    inscricao: InscricaoCompleta,
    pessoa: Entrante,
  ) {
    const c = inscricao.categoria;
    if (pessoa.id && inscricao.integrantes.some((i) => i.userId === pessoa.id)) {
      throw new ConflictException('Você já está nesta equipe.');
    }
    if (inscricao.integrantes.length >= c.atletasMax) {
      throw new BadRequestException('A equipe já está completa.');
    }
    if (calcularIdadeExataEmData(pessoa.dataNascimento, new Date()) < 18) {
      throw new BadRequestException('O link de convite é para maiores de 18 anos. Menores entram pelo responsável da inscrição.');
    }
    const erroIdade = cabeNaCategoria(pessoa.nomeCompleto, pessoa.dataNascimento, c, anoReferencia(c));
    if (erroIdade) throw new BadRequestException(erroIdade);
    if (inscricao.integrantes.some((i) => i.cpf === pessoa.cpf)) {
      throw new ConflictException('Você já está nesta equipe.');
    }
    await this.inscricoes.conferirCpfsNaCategoria(tx, c.id, [pessoa.cpf], inscricao.id);
  }

  private async inscricaoDoConvite(
    tx: Prisma.TransactionClient | PrismaService,
    token: string,
  ): Promise<InscricaoCompleta> {
    if (!token || token.length > 64) throw new NotFoundException(LINK_INVALIDO);
    const achada = await tx.inscricao.findUnique({ where: { conviteToken: token }, select: { id: true } });
    if (!achada) throw new NotFoundException(LINK_INVALIDO);
    const inscricao = await this.estado.carregar(tx, achada.id);
    if (!estaAtiva(inscricao.status) || formatoDaCategoria(inscricao.categoria.atletasMax) === 'individual') {
      throw new GoneException('Esta inscrição foi encerrada e o convite não vale mais.');
    }
    const vencida = inscricaoVencida(inscricao, new Date());
    if (vencida.fila || vencida.prazo) {
      throw new GoneException('O prazo desta inscrição acabou e o convite não vale mais.');
    }
    return inscricao;
  }

  // ---------- autorização do responsável legal ----------

  async resumoAutorizacao(token: string): Promise<AutorizacaoResumo> {
    const { inscricao, integrante } = await this.integranteDaAutorizacao(this.prisma, token);
    const docs = await this.estado.documentosPorDono(this.prisma, inscricao);
    return {
      atleta: integrante.nomeCompleto,
      idade: calcularIdadeExataEmData(integrante.dataNascimento, new Date()),
      prova: prova(inscricao.categoria),
      ...(inscricao.nomeEquipe ? { equipe: inscricao.nomeEquipe } : {}),
      data: inscricao.categoria.modalidade.dataResumo,
      local: inscricao.categoria.modalidade.local,
      ...(integrante.responsavelNome ? { responsavelNome: integrante.responsavelNome } : {}),
      documentos: documentosExigidos(
        tiposExigidos(inscricao.categoria),
        docs.get(donoChaveDoIntegrante(integrante)) ?? [],
        inscricao.id,
      ),
    };
  }

  /** O responsável legal autoriza e, se quiser, já manda os documentos do menor (`arquivos` por slug do tipo). */
  async autorizar(token: string, dto: AutorizarDto, arquivos: Record<string, ArquivoRecebido>): Promise<MensagemApi> {
    if (!validarCpf(dto.cpf)) throw new BadRequestException('Informe um CPF válido.');
    const { inscricao, integrante } = await this.integranteDaAutorizacao(this.prisma, token);
    if (limparCpf(dto.cpf) === integrante.cpf) {
      throw new BadRequestException('O CPF do responsável não pode ser o mesmo do menor.');
    }
    const tipos = tiposExigidos(inscricao.categoria);
    for (const slug of Object.keys(arquivos)) {
      if (!tipos.some((t) => t.slug === slug)) {
        throw new BadRequestException('Documento que não é pedido nesta modalidade.');
      }
    }
    for (const [slug, arquivo] of Object.entries(arquivos)) {
      const tipo = tipos.find((t) => t.slug === slug)!;
      await this.documentos.gravar(
        {
          donoChave: donoChaveDoIntegrante(integrante),
          tipoId: tipo.id,
          escopo: tipo.reaproveitavel ? 'PERFIL' : inscricao.id,
          cpfAvulso: integrante.cpf,
        },
        arquivo,
      );
    }

    const agora = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.estado.travarInscricao(tx, inscricao.id);
      const atual = await tx.integranteInscricao.findUnique({ where: { id: integrante.id } });
      if (!atual || atual.autorizacaoTokenHash !== hashToken(token)) {
        throw new NotFoundException('Este link de autorização não vale mais.');
      }
      await tx.integranteInscricao.update({
        where: { id: integrante.id },
        data: {
          situacao: 'CONFIRMADO',
          autorizadoEm: agora,
          autorizacaoTokenHash: null,
          responsavelNome: dto.nome.trim(),
          responsavelCpf: limparCpf(dto.cpf),
          responsavelParentesco: dto.parentesco,
          ...(dto.camiseta ? { camiseta: dto.camiseta } : {}),
        },
      });
      await this.estado.registrar(tx, inscricao.id, 'autorizado', `${dto.nome.trim()} autorizou ${integrante.nomeCompleto}`);
      await this.inscricoes.recalcularDoDono(tx, donoChaveDoIntegrante(integrante), inscricao.id, agora);
    });

    await this.mail.avisar({
      para: inscricao.user.email,
      nome: inscricao.user.nomeCompleto,
      assunto: `Autorização de ${integrante.nomeCompleto} recebida`,
      paragrafos: [`${dto.nome.trim()} autorizou ${integrante.nomeCompleto} na inscrição ${inscricao.protocolo}.`],
      caminho: `/minha-conta/inscricoes/${inscricao.id}`,
      rotuloLink: 'Ver a inscrição',
    });
    return { message: 'Autorização registrada. Obrigado!' };
  }

  private async integranteDaAutorizacao(tx: Prisma.TransactionClient | PrismaService, token: string) {
    const invalido = 'Este link de autorização não existe ou já foi usado.';
    if (!token || token.length > 64) throw new NotFoundException(invalido);
    const integrante = await tx.integranteInscricao.findUnique({
      where: { autorizacaoTokenHash: hashToken(token) },
    });
    if (!integrante) throw new NotFoundException(invalido);
    const inscricao = await this.estado.carregar(tx, integrante.inscricaoId);
    if (!estaAtiva(inscricao.status)) {
      throw new GoneException('Esta inscrição foi encerrada e não precisa mais de autorização.');
    }
    const vencida = inscricaoVencida(inscricao, new Date());
    if (vencida.fila || vencida.prazo) {
      throw new GoneException('O prazo desta inscrição acabou e a autorização não vale mais.');
    }
    return { inscricao, integrante };
  }
}
