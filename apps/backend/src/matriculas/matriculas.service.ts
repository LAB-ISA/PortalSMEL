import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { MatriculaStatus, Prisma } from '@prisma/client';
import type {
  DocumentoExigido,
  MatriculaAdmin,
  MatriculaCriada,
  MatriculaDetalhe,
  MatriculaResumo,
} from '@festival-de-verao/shared-types';
import * as crypto from 'crypto';
import { calcularIdadeExataEmData } from '../common/utils/idade.util';
import {
  ArquivoRecebido,
  DocumentosPessoaService,
  ESCOPO_PERFIL,
} from '../documentos-pessoa/documentos-pessoa.service';
import { documentosExigidos, FILA_CONFIRMAR_HORAS, limiteConfirmacaoFila, novoPrazo, type TipoExigido } from '../inscricoes/inscricao-regras';
import { InscricoesService } from '../inscricoes/inscricoes.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { CriarMatriculaDto } from './dtos/criar-matricula.dto';
import {
  cabeNaTurma,
  calcularStatusMatricula,
  prazoMatricula,
  STATUS_MATRICULA_ATIVOS,
  STATUS_MATRICULA_OCUPA_VAGA,
  statusApi,
} from './matricula-regras';

type Tx = Prisma.TransactionClient | PrismaService;
type Aviso = Parameters<MailService['avisar']>[0];

const PROTOCOLO_ALFABETO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_TENTATIVAS_PROTOCOLO = 5;

export const TITULO_STATUS_MATRICULA: Record<MatriculaStatus, string> = {
  PENDENTE_DOCUMENTOS: 'Faltam documentos',
  EM_ANALISE: 'Documentos em análise',
  CONFIRMADA: 'Matrícula confirmada',
  LISTA_ESPERA: 'Na lista de espera',
  CANCELADA: 'Matrícula cancelada',
};

/** Tudo o que as telas e as regras precisam de uma matrícula. */
export const INCLUIR_MATRICULA = {
  turma: {
    include: {
      projeto: true,
      documentos: { include: { tipo: true }, orderBy: { ordem: 'asc' } },
    },
  },
  historico: { orderBy: { createdAt: 'asc' } },
  user: { select: { id: true, nomeCompleto: true, email: true, telefone: true } },
} satisfies Prisma.MatriculaInclude;

export type MatriculaCompleta = Prisma.MatriculaGetPayload<{ include: typeof INCLUIR_MATRICULA }>;

export interface MatriculaPromovida {
  matriculaId: string;
}

/** Dono dos documentos do aluno: o dependente ou a própria conta de quem matriculou. */
export function donoChaveDaMatricula(m: { userId: string; dependenteId: string | null }): string {
  return m.dependenteId ? `D:${m.dependenteId}` : `U:${m.userId}`;
}

/** Matrículas cujo aluno é o dono dos documentos ("U:" ou "D:"; menor sem conta "C:" não faz matrícula). */
export function filtroMatriculaDoDono(donoChave: string): Prisma.MatriculaWhereInput | null {
  const [tipo, valor] = [donoChave.slice(0, 1), donoChave.slice(2)];
  if (tipo === 'U') return { userId: valor, dependenteId: null };
  if (tipo === 'D') return { dependenteId: valor };
  return null;
}

export function tiposDaTurma(turma: MatriculaCompleta['turma']): TipoExigido[] {
  return turma.documentos
    .filter((d) => d.tipo.ativo)
    .map((d) => ({ id: d.tipo.id, slug: d.tipo.slug, nome: d.tipo.nome, reaproveitavel: d.tipo.reaproveitavel }));
}

function nomeTurma(turma: MatriculaCompleta['turma']): string {
  return `${turma.projeto.nome} · ${turma.nome}`;
}

/**
 * Matrícula em turma de projeto ou escolinha, para a própria pessoa ou um dependente. Sem convite nem autorização: quem
 * matricula é o responsável. Vaga, fila (48 h para confirmar) e prazo de 7 dias para os documentos seguem o Festival.
 * Toda checagem de dono fica aqui (404 para matrícula de outra pessoa).
 */
@Injectable()
export class MatriculasService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documentos: DocumentosPessoaService,
    private readonly inscricoes: InscricoesService,
    private readonly mail: MailService,
  ) {}

  /** Documento enviado pelo perfil: as matrículas ativas da pessoa saem de "pendente" na hora. */
  onModuleInit(): void {
    this.documentos.aoEnviarDoPerfil((donoChave) =>
      this.prisma.$transaction((tx) => this.recalcularDoDono(tx, donoChave, new Date())),
    );
  }

  // ---------- criar ----------

  async criar(usuarioId: string, dto: CriarMatriculaDto): Promise<MatriculaCriada> {
    const agora = new Date();
    const conta = await this.prisma.user.findUnique({
      where: { id: usuarioId },
      select: { id: true, nomeCompleto: true, cpf: true, dataNascimento: true },
    });
    if (!conta) throw new NotFoundException('Conta não encontrada.');

    let aluno: { nome: string; cpf: string; nascimento: Date; dependenteId: string | null };
    if (dto.dependenteId) {
      const dep = await this.prisma.dependente.findFirst({ where: { id: dto.dependenteId, responsavelId: usuarioId } });
      if (!dep) throw new NotFoundException('Dependente não encontrado.');
      aluno = { nome: dep.nomeCompleto, cpf: dep.cpf, nascimento: dep.dataNascimento, dependenteId: dep.id };
    } else {
      aluno = { nome: conta.nomeCompleto, cpf: conta.cpf, nascimento: conta.dataNascimento, dependenteId: null };
    }

    return this.prisma.$transaction(async (tx) => {
      const ref = await tx.turma.findUnique({ where: { id: dto.turmaId }, select: { id: true } });
      if (!ref) throw new NotFoundException('Turma não encontrada.');
      await this.travarTurma(tx, ref.id);
      const turma = await tx.turma.findUniqueOrThrow({ where: { id: ref.id }, include: { projeto: true } });
      if (!turma.projeto.ativo) throw new NotFoundException('Turma não encontrada.');
      if (!turma.matriculasAbertas) throw new BadRequestException('As matrículas desta turma estão fechadas.');
      const erroIdade = cabeNaTurma(aluno.nome, aluno.nascimento, turma, agora);
      if (erroIdade) throw new BadRequestException(erroIdade);

      const repetida = await tx.matricula.findFirst({
        where: { turmaId: turma.id, alunoCpf: aluno.cpf, status: { in: STATUS_MATRICULA_ATIVOS } },
        select: { id: true },
      });
      if (repetida) throw new ConflictException(`${aluno.nome} já está matriculado(a) nesta turma.`);

      const ocupadas = await tx.matricula.count({
        where: { turmaId: turma.id, status: { in: STATUS_MATRICULA_OCUPA_VAGA } },
      });
      const naFila = ocupadas >= turma.vagas;
      const criada = await this.criarComProtocolo(tx, agora.getUTCFullYear(), {
        turmaId: turma.id,
        userId: usuarioId,
        dependenteId: aluno.dependenteId,
        alunoNome: aluno.nome,
        alunoCpf: aluno.cpf,
        alunoNascimento: aluno.nascimento,
        // Provisório: o recálculo decide pelos documentos (sem documentos exigidos, já sai confirmada).
        status: naFila ? 'LISTA_ESPERA' : 'PENDENTE_DOCUMENTOS',
        prazoEm: naFila ? null : novoPrazo(agora),
      });
      await this.registrar(tx, criada.id, 'criada', `Matrícula de ${aluno.nome} enviada`);
      if (naFila) await this.registrar(tx, criada.id, 'status', TITULO_STATUS_MATRICULA.LISTA_ESPERA);
      const { novo } = await this.recalcular(tx, criada.id, agora);
      const m = await tx.matricula.findUniqueOrThrow({ where: { id: criada.id } });
      return {
        id: m.id,
        protocolo: m.protocolo,
        status: statusApi(novo),
        ...(naFila ? { posicaoEspera: await this.posicaoNaFila(tx, m) } : {}),
      };
    });
  }

  // ---------- acompanhar ----------

  /** Matrículas que a pessoa fez (dela e dos dependentes). O status é recalculado: documento do perfil vale aqui também. */
  async listarMinhas(usuarioId: string): Promise<MatriculaResumo[]> {
    await this.recalcularAtivas({ userId: usuarioId });
    const lista = await this.prisma.matricula.findMany({
      where: { userId: usuarioId },
      include: INCLUIR_MATRICULA,
      orderBy: { createdAt: 'desc' },
    });
    return Promise.all(lista.map((m) => this.resumo(this.prisma, m)));
  }

  async buscarMinha(usuarioId: string, id: string): Promise<MatriculaDetalhe> {
    await this.daPessoa(usuarioId, id);
    await this.recalcularAtivas({ id });
    return this.detalhe(this.prisma, await this.carregar(this.prisma, id));
  }

  // ---------- documentos ----------

  async enviarDocumento(
    usuarioId: string,
    id: string,
    tipoSlug: string,
    arquivo: ArquivoRecebido | undefined,
  ): Promise<DocumentoExigido[]> {
    if (!arquivo?.buffer?.length) throw new BadRequestException('Selecione o arquivo do documento.');
    const m = await this.daPessoa(usuarioId, id);
    if (m.status === 'CANCELADA') throw new BadRequestException('Esta matrícula não recebe mais documentos.');
    const tipo = tiposDaTurma(m.turma).find((t) => t.slug === tipoSlug);
    if (!tipo) throw new NotFoundException('Este documento não é pedido nesta turma.');
    const donoChave = donoChaveDaMatricula(m);

    await this.documentos.gravar(
      {
        donoChave,
        tipoId: tipo.id,
        escopo: tipo.reaproveitavel ? ESCOPO_PERFIL : m.id,
        usuarioId: m.dependenteId ? null : m.userId,
        dependenteId: m.dependenteId,
      },
      arquivo,
    );

    const agora = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.registrar(tx, m.id, 'documento', `${tipo.nome} enviado`);
      await this.recalcularDoDono(tx, donoChave, agora);
      // O documento do perfil também vale nas inscrições do Festival da mesma pessoa.
      if (tipo.reaproveitavel) await this.inscricoes.recalcularDoDono(tx, donoChave, null, agora);
    });
    return this.documentosExigidosDe(this.prisma, await this.carregar(this.prisma, m.id));
  }

  /**
   * Recalcula as matrículas ativas de uma pessoa depois de mudar um documento dela (envio, aprovação ou recusa). A
   * análise de documentos do painel (etapa 5) chama este método junto com o das inscrições.
   */
  async recalcularDoDono(tx: Prisma.TransactionClient, donoChave: string, agora: Date = new Date()) {
    const filtro = filtroMatriculaDoDono(donoChave);
    if (!filtro) return;
    const ids = await tx.matricula.findMany({
      where: { ...filtro, status: { in: STATUS_MATRICULA_ATIVOS } },
      select: { id: true },
    });
    for (const { id } of ids) await this.recalcular(tx, id, agora);
  }

  // ---------- ações de quem matriculou ----------

  async cancelar(usuarioId: string, id: string, motivo?: string): Promise<MatriculaDetalhe> {
    const agora = new Date();
    const promovidas = await this.prisma.$transaction(async (tx) => {
      const ref = await this.daPessoa(usuarioId, id, tx);
      await this.travarTurma(tx, ref.turmaId);
      const m = await this.carregar(tx, id);
      if (m.status === 'CANCELADA') throw new BadRequestException('Esta matrícula já foi cancelada.');
      const ocupavaVaga = STATUS_MATRICULA_OCUPA_VAGA.includes(m.status);
      await this.encerrar(tx, id, motivo?.trim() || 'Cancelada por quem fez a matrícula', agora);
      return ocupavaVaga ? this.preencherVagas(tx, m.turmaId, agora) : [];
    });
    await this.avisarPromovidas(promovidas);
    return this.buscarMinha(usuarioId, id);
  }

  /** Quem estava na fila confirma a vaga que abriu (dentro das 48 h); se faltam documentos, começa o prazo de 7 dias. */
  async confirmarVaga(usuarioId: string, id: string): Promise<MatriculaDetalhe> {
    const agora = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM matriculas WHERE id = ${id} FOR UPDATE`;
      const m = await this.daPessoa(usuarioId, id, tx);
      if (!m.filaConfirmarAte || m.status === 'CANCELADA') {
        throw new BadRequestException('Não há vaga esperando confirmação nesta matrícula.');
      }
      if (m.filaConfirmarAte < agora) throw new BadRequestException('O prazo para confirmar a vaga acabou.');
      await tx.matricula.update({ where: { id }, data: { filaConfirmarAte: null, prazoEm: null } });
      await this.registrar(tx, id, 'vaga_confirmada', 'Vaga confirmada');
      await this.recalcular(tx, id, agora);
    });
    return this.buscarMinha(usuarioId, id);
  }

  // ---------- painel ----------

  /** Matrículas das turmas de um projeto, por turma e ordem de chegada (só ADMIN chega aqui). */
  async listarDoProjeto(projetoSlug: string): Promise<MatriculaAdmin[]> {
    const projeto = await this.prisma.projeto.findUnique({ where: { slug: projetoSlug }, select: { id: true } });
    if (!projeto) throw new NotFoundException('Projeto não encontrado.');
    await this.recalcularAtivas({ turma: { projetoId: projeto.id } });
    const lista = await this.prisma.matricula.findMany({
      where: { turma: { projetoId: projeto.id } },
      include: INCLUIR_MATRICULA,
      orderBy: [{ turma: { ordem: 'asc' } }, { createdAt: 'asc' }, { id: 'asc' }],
    });
    const agora = new Date();
    return Promise.all(
      lista.map(async (m) => ({
        id: m.id,
        protocolo: m.protocolo,
        turmaId: m.turmaId,
        turma: m.turma.nome,
        aluno: m.alunoNome,
        idade: calcularIdadeExataEmData(m.alunoNascimento, agora),
        paraDependente: Boolean(m.dependenteId),
        responsavel: m.user.nomeCompleto,
        responsavelEmail: m.user.email,
        responsavelTelefone: m.user.telefone,
        status: statusApi(m.status),
        criadaEm: m.createdAt.toISOString(),
        ...this.datas(m),
        ...(m.status === 'LISTA_ESPERA' ? { posicaoEspera: await this.posicaoNaFila(this.prisma, m) } : {}),
        documentos: await this.documentosExigidosDe(this.prisma, m),
      })),
    );
  }

  /**
   * A organização cancela uma matrícula do projeto (com motivo obrigatório). Se ela ocupava vaga, a vaga passa para a
   * fila na hora; quem fez a matrícula e quem foi promovido recebem e-mail.
   */
  async cancelarPelaOrganizacao(
    projetoSlug: string,
    id: string,
    motivo: string,
  ): Promise<{ protocolo: string; promovidas: number }> {
    const agora = new Date();
    const motivoLimpo = motivo.trim();
    const { m, promovidas } = await this.prisma.$transaction(async (tx) => {
      const ref = await tx.matricula.findFirst({
        where: { id, turma: { projeto: { slug: projetoSlug } } },
        select: { turmaId: true },
      });
      // Matrícula de outro projeto responde como inexistente: o endereço não deixa mexer fora do projeto da página.
      if (!ref) throw new NotFoundException('Matrícula não encontrada neste projeto.');
      await this.travarTurma(tx, ref.turmaId);
      const atual = await this.carregar(tx, id);
      if (atual.status === 'CANCELADA') throw new BadRequestException('Esta matrícula já foi cancelada.');
      const ocupavaVaga = STATUS_MATRICULA_OCUPA_VAGA.includes(atual.status);
      await this.encerrar(tx, id, `Cancelada pela organização: ${motivoLimpo}`, agora);
      return { m: atual, promovidas: ocupavaVaga ? await this.preencherVagas(tx, atual.turmaId, agora) : [] };
    });
    await this.mail.avisar({
      para: m.user.email,
      nome: m.user.nomeCompleto,
      assunto: 'Matrícula cancelada pela organização',
      paragrafos: [
        `A matrícula ${m.protocolo} de ${m.alunoNome} em ${nomeTurma(m.turma)} foi cancelada pela organização.`,
        `Motivo: ${motivoLimpo}`,
        'Em caso de dúvida, fale com a coordenação do projeto.',
      ],
      caminho: `/minha-conta/matriculas/${m.id}`,
      rotuloLink: 'Ver a matrícula',
    });
    await this.avisarPromovidas(promovidas);
    return { protocolo: m.protocolo, promovidas: promovidas.length };
  }

  // ---------- fila e encerramento (também usados pela tarefa de prazos) ----------

  /** Ocupa as vagas livres da turma com a fila, por ordem de chegada. Chamar com a turma travada. */
  async preencherVagas(tx: Prisma.TransactionClient, turmaId: string, agora: Date): Promise<MatriculaPromovida[]> {
    const turma = await tx.turma.findUniqueOrThrow({ where: { id: turmaId }, select: { vagas: true } });
    const ocupadas = await tx.matricula.count({
      where: { turmaId, status: { in: STATUS_MATRICULA_OCUPA_VAGA } },
    });
    const livres = turma.vagas - ocupadas;
    if (livres <= 0) return [];
    const candidatas = await tx.matricula.findMany({
      where: { turmaId, status: 'LISTA_ESPERA' },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: livres,
      select: { id: true },
    });
    for (const c of candidatas) {
      // Sai da fila com status provisório; o recálculo decide pelos documentos. O prazo só começa quando confirmar.
      await tx.matricula.update({
        where: { id: c.id },
        data: { status: 'PENDENTE_DOCUMENTOS', filaConfirmarAte: limiteConfirmacaoFila(agora), prazoEm: null },
      });
      await this.registrar(tx, c.id, 'vaga', `Vaga liberada: confirme em até ${FILA_CONFIRMAR_HORAS} horas`);
      await this.recalcular(tx, c.id, agora);
    }
    return candidatas.map((c) => ({ matriculaId: c.id }));
  }

  async avisarPromovidas(promovidas: MatriculaPromovida[]): Promise<void> {
    for (const p of promovidas) {
      const m = await this.carregar(this.prisma, p.matriculaId);
      await this.mail.avisar({
        para: m.user.email,
        nome: m.user.nomeCompleto,
        assunto: 'Abriu uma vaga na turma',
        paragrafos: [
          `Abriu uma vaga em ${nomeTurma(m.turma)} e ela está reservada para a matrícula ${m.protocolo} (${m.alunoNome}).`,
          `Confirme em até ${FILA_CONFIRMAR_HORAS} horas. Sem confirmação, a vaga passa para a próxima pessoa da fila.`,
        ],
        caminho: `/minha-conta/matriculas/${m.id}`,
        rotuloLink: 'Confirmar a vaga',
      });
    }
  }

  /** Cancela (por quem matriculou, pelo prazo ou pela fila). Não promove a fila: quem chama decide. */
  async encerrar(tx: Prisma.TransactionClient, id: string, motivo: string, agora: Date) {
    await tx.matricula.update({
      where: { id },
      data: {
        status: 'CANCELADA',
        motivoCancelamento: motivo.slice(0, 300),
        canceladaEm: agora,
        prazoEm: null,
        filaConfirmarAte: null,
      },
    });
    await this.registrar(tx, id, 'cancelada', `Matrícula cancelada: ${motivo}`);
  }

  async travarTurma(tx: Prisma.TransactionClient, turmaId: string) {
    await tx.$queryRaw`SELECT id FROM turmas WHERE id = ${turmaId} FOR UPDATE`;
  }

  async carregar(tx: Tx, id: string): Promise<MatriculaCompleta> {
    const m = await tx.matricula.findUnique({ where: { id }, include: INCLUIR_MATRICULA });
    if (!m) throw new NotFoundException('Matrícula não encontrada.');
    return m;
  }

  /** Recalcula status e prazo pelos documentos. Grava e registra na linha do tempo quando o status muda. */
  async recalcular(
    tx: Prisma.TransactionClient,
    id: string,
    agora: Date,
  ): Promise<{ anterior: MatriculaStatus; novo: MatriculaStatus }> {
    const m = await this.carregar(tx, id);
    const anterior = m.status;
    const docs = await this.documentosExigidosDe(tx, m);
    const novo = calcularStatusMatricula(anterior, docs.map((d) => d.status));
    const prazo = prazoMatricula(anterior, novo, m.prazoEm, agora, Boolean(m.filaConfirmarAte));
    const prazoMudou = (prazo?.getTime() ?? null) !== (m.prazoEm?.getTime() ?? null);
    if (novo !== anterior || prazoMudou) {
      await tx.matricula.update({
        where: { id },
        data: { status: novo, prazoEm: prazo, ...(prazoMudou ? { avisoPrazoEnviadoEm: null } : {}) },
      });
    }
    if (novo !== anterior) await this.registrar(tx, id, 'status', TITULO_STATUS_MATRICULA[novo]);
    return { anterior, novo };
  }

  // ---------- apoio ----------

  async recalcularAtivas(filtro: Prisma.MatriculaWhereInput) {
    const ativas = await this.prisma.matricula.findMany({
      where: { ...filtro, status: { in: STATUS_MATRICULA_OCUPA_VAGA } },
      select: { id: true },
    });
    if (!ativas.length) return;
    const agora = new Date();
    await this.prisma.$transaction(async (tx) => {
      for (const { id } of ativas) await this.recalcular(tx, id, agora);
    });
  }

  /** Só quem fez a matrícula vê e altera; para qualquer outra pessoa, 404. */
  private async daPessoa(usuarioId: string, id: string, tx: Tx = this.prisma): Promise<MatriculaCompleta> {
    const m = await tx.matricula.findFirst({ where: { id, userId: usuarioId }, select: { id: true } });
    if (!m) throw new NotFoundException('Matrícula não encontrada.');
    return this.carregar(tx, id);
  }

  private async documentosExigidosDe(tx: Tx, m: MatriculaCompleta): Promise<DocumentoExigido[]> {
    const tipos = tiposDaTurma(m.turma);
    if (!tipos.length) return [];
    const docs = await tx.documentoPessoa.findMany({
      where: { donoChave: donoChaveDaMatricula(m), escopo: { in: [ESCOPO_PERFIL, m.id] } },
      select: { id: true, tipoId: true, escopo: true, status: true, motivoRecusa: true },
    });
    return documentosExigidos(tipos, docs, m.id);
  }

  private async posicaoNaFila(tx: Tx, m: { id: string; turmaId: string; createdAt: Date }) {
    return tx.matricula.count({
      where: {
        turmaId: m.turmaId,
        status: 'LISTA_ESPERA',
        OR: [{ createdAt: { lt: m.createdAt } }, { createdAt: m.createdAt, id: { lte: m.id } }],
      },
    });
  }

  private datas(m: MatriculaCompleta) {
    return {
      ...(m.prazoEm ? { prazoEm: m.prazoEm.toISOString() } : {}),
      ...(m.filaConfirmarAte ? { filaConfirmarAte: m.filaConfirmarAte.toISOString() } : {}),
    };
  }

  private async resumo(tx: Tx, m: MatriculaCompleta): Promise<MatriculaResumo> {
    return {
      id: m.id,
      protocolo: m.protocolo,
      projetoSlug: m.turma.projeto.slug,
      projeto: m.turma.projeto.nome,
      turmaId: m.turmaId,
      turma: m.turma.nome,
      aluno: m.alunoNome,
      paraDependente: Boolean(m.dependenteId),
      status: statusApi(m.status),
      criadaEm: m.createdAt.toISOString(),
      ...this.datas(m),
      ...(m.status === 'LISTA_ESPERA' ? { posicaoEspera: await this.posicaoNaFila(tx, m) } : {}),
    };
  }

  private async detalhe(tx: Tx, m: MatriculaCompleta): Promise<MatriculaDetalhe> {
    const dias = Array.isArray(m.turma.diasSemana)
      ? m.turma.diasSemana.filter((d): d is string => typeof d === 'string')
      : [];
    return {
      ...(await this.resumo(tx, m)),
      diasSemana: dias,
      horario: m.turma.horario,
      local: m.turma.local,
      faixaEtaria: m.turma.faixaEtaria,
      documentos: await this.documentosExigidosDe(tx, m),
      podeEnviar: m.status !== 'CANCELADA',
      linhaDoTempo: m.historico.map((h) => ({ data: h.createdAt.toISOString(), titulo: h.descricao })),
    };
  }

  private async registrar(tx: Tx, matriculaId: string, tipo: string, descricao: string) {
    await tx.matriculaHistorico.create({ data: { matriculaId, tipo, descricao: descricao.slice(0, 300) } });
  }

  private async criarComProtocolo(
    tx: Prisma.TransactionClient,
    ano: number,
    dados: Omit<Prisma.MatriculaUncheckedCreateInput, 'protocolo'>,
  ) {
    for (let tentativa = 0; tentativa < MAX_TENTATIVAS_PROTOCOLO; tentativa += 1) {
      try {
        return await tx.matricula.create({
          data: { ...dados, protocolo: gerarProtocolo(ano) },
          select: { id: true },
        });
      } catch (error) {
        const repetiu =
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002' &&
          String(error.meta?.target ?? '').includes('protocolo');
        if (!repetiu) throw error;
      }
    }
    throw new ConflictException('Não foi possível gerar o protocolo. Tente de novo.');
  }
}

/** MT + ano com 2 dígitos + 6 caracteres sem ambiguidade (ex.: MT26-7KQ2XA). */
export function gerarProtocolo(ano: number): string {
  const bytes = crypto.randomBytes(6);
  let sufixo = '';
  for (let i = 0; i < 6; i += 1) sufixo += PROTOCOLO_ALFABETO[bytes[i] % PROTOCOLO_ALFABETO.length];
  return `MT${String(ano).slice(-2)}-${sufixo}`;
}

