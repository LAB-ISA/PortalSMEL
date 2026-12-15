import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { IntegranteSituacao, Prisma } from '@prisma/client';
import type {
  DocumentoExigido,
  InscricaoCriada,
  InscricaoDetalhe,
  InscricaoResumo,
  StatusInscricao,
} from '@festival-de-verao/shared-types';
import * as crypto from 'crypto';
import {
  STATUS_ATIVOS,
  STATUS_QUE_OCUPAM_VAGA,
} from '../common/constants/inscricao-vagas.constants';
import { limparCpf, validarCpf } from '../common/utils/cpf.util';
import {
  calcularIdadeExataEmData,
  parseDataNascimentoUtc,
} from '../common/utils/idade.util';
import { estaComInscricoesEfetivamenteAbertas } from '../common/utils/janela-inscricao.util';
import {
  ArquivoRecebido,
  DocumentosPessoaService,
} from '../documentos-pessoa/documentos-pessoa.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { CriarInscricaoDto } from './dtos/criar-inscricao.dto';
import { IntegranteNovoDto } from './dtos/integrante.dto';
import { FilaEsperaService } from './fila-espera.service';
import {
  anoReferencia,
  donoChaveDoIntegrante,
  estaAtiva,
  formatoDaCategoria,
  INCLUIR_INSCRICAO,
  InscricaoCompleta,
  InscricaoEstadoService,
  prova,
  tiposExigidos,
} from './inscricao-estado.service';
import { cabeNaCategoria, documentosExigidos, novoPrazo } from './inscricao-regras';

const PROTOCOLO_ALFABETO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_TENTATIVAS_PROTOCOLO = 5;

/** Aviso por e-mail mandado depois que a transação grava. */
type Aviso = Parameters<MailService['avisar']>[0];

/** Atleta pronto para gravar, já conferido. */
interface IntegranteValidado {
  situacao: IntegranteSituacao;
  ehResponsavel: boolean;
  userId: string | null;
  dependenteId: string | null;
  nomeCompleto: string;
  cpf: string;
  dataNascimento: Date;
  camiseta: string | null;
  responsavelEmail: string | null;
  responsavelNome: string | null;
  autorizacaoTokenHash: string | null;
  autorizadoEm: Date | null;
  /** Só para o e-mail de autorização (nunca gravado). */
  tokenAutorizacao?: string;
}

/** Integrantes que são a pessoa dona dos documentos ("U:", "D:" ou "C:"). */
export function filtroIntegranteDoDono(donoChave: string): Prisma.IntegranteInscricaoWhereInput {
  const [tipo, valor] = [donoChave.slice(0, 1), donoChave.slice(2)];
  if (tipo === 'U') return { userId: valor };
  if (tipo === 'D') return { dependenteId: valor };
  return { cpf: valor, userId: null, dependenteId: null };
}

export function gerarToken(): { cru: string; hash: string } {
  const cru = crypto.randomBytes(32).toString('base64url');
  return { cru, hash: hashToken(cru) };
}

export function hashToken(cru: string): string {
  return crypto.createHash('sha256').update(cru).digest('hex');
}

@Injectable()
export class InscricoesService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly estado: InscricaoEstadoService,
    private readonly fila: FilaEsperaService,
    private readonly documentos: DocumentosPessoaService,
    private readonly mail: MailService,
  ) {}

  /** Documento enviado pelo perfil: as inscrições ativas da pessoa saem de "pendente" na hora. */
  onModuleInit(): void {
    this.documentos.aoEnviarDoPerfil((donoChave) =>
      this.prisma.$transaction((tx) => this.recalcularDoDono(tx, donoChave, null, new Date())),
    );
  }

  // ---------- criar ----------

  async criar(usuarioId: string, dto: CriarInscricaoDto): Promise<InscricaoCriada> {
    const agora = new Date();
    const responsavel = await this.prisma.user.findUnique({
      where: { id: usuarioId },
      select: { id: true, nomeCompleto: true, cpf: true, dataNascimento: true },
    });
    if (!responsavel) throw new NotFoundException('Conta não encontrada.');
    if (calcularIdadeExataEmData(responsavel.dataNascimento, agora) < 18) {
      throw new ForbiddenException('Só maiores de 18 anos podem fazer inscrições.');
    }

    const avisos: Aviso[] = [];
    const criada = await this.prisma.$transaction(async (tx) => {
      const ref = await tx.categoria.findUnique({ where: { id: dto.categoriaId }, select: { id: true } });
      if (!ref) throw new NotFoundException('Categoria não encontrada.');
      await this.estado.travarCategoria(tx, ref.id);
      const categoria = await this.categoriaParaInscrever(tx, ref.id, agora);
      const ano = anoReferencia(categoria);
      const formato = formatoDaCategoria(categoria.atletasMax);

      const integrantes: IntegranteValidado[] = [];
      if (dto.responsavelCompete) {
        this.conferirIdade(responsavel.nomeCompleto, responsavel.dataNascimento, categoria, ano);
        integrantes.push({
          situacao: 'CONFIRMADO',
          ehResponsavel: true,
          userId: responsavel.id,
          dependenteId: null,
          nomeCompleto: responsavel.nomeCompleto,
          cpf: responsavel.cpf,
          dataNascimento: responsavel.dataNascimento,
          camiseta: dto.camiseta ?? null,
          responsavelEmail: null,
          responsavelNome: null,
          autorizacaoTokenHash: null,
          autorizadoEm: null,
        });
      }
      for (const item of dto.integrantes) {
        integrantes.push(
          await this.validarIntegrante(tx, usuarioId, item, categoria, ano, agora),
        );
      }

      const total = integrantes.length;
      if (formato === 'individual' && total === 0) {
        throw new BadRequestException('Inclua pelo menos um atleta. Se você vai competir, marque "Vou competir".');
      }
      if (total > categoria.atletasMax) {
        throw new BadRequestException(`Esta categoria aceita no máximo ${categoria.atletasMax} atleta(s).`);
      }
      if (formato === 'individual' && total !== 1) {
        throw new BadRequestException('A inscrição individual é de um atleta só.');
      }
      if (formato === 'equipe' && !dto.nomeEquipe?.trim()) {
        throw new BadRequestException('Dê um nome para a equipe.');
      }
      if (total === 0) {
        // Técnico/responsável criando dupla ou equipe adulta para chamar todos pelo link: impede travar várias vagas vazias.
        const vaziaAberta = await tx.inscricao.findFirst({
          where: {
            userId: usuarioId,
            categoriaId: categoria.id,
            status: { in: STATUS_ATIVOS },
            integrantes: { none: {} },
          },
          select: { id: true },
        });
        if (vaziaAberta) {
          throw new ConflictException(
            'Você já tem uma inscrição aguardando atletas nesta categoria. Use o link dela para chamar a equipe antes de abrir outra.',
          );
        }
      }
      this.conferirCpfsRepetidos(integrantes);
      await this.conferirCpfsNaCategoria(tx, categoria.id, integrantes.map((i) => i.cpf));

      const [ocupadas, filaAtual] = await Promise.all([
        tx.inscricao.count({
          where: { categoriaId: categoria.id, status: { in: STATUS_QUE_OCUPAM_VAGA } },
        }),
        tx.inscricao.count({
          where: { categoriaId: categoria.id, status: 'LISTA_ESPERA' },
        }),
      ]);
      const naFila = ocupadas >= categoria.limiteVagas || filaAtual > 0;
      const conviteToken = formato === 'individual' ? null : gerarToken().cru;

      const inscricao = await this.criarComProtocolo(tx, ano, {
        userId: usuarioId,
        categoriaId: categoria.id,
        representanteNaEquipe: dto.responsavelCompete,
        nomeEquipe: formato === 'individual' ? null : dto.nomeEquipe?.trim() || null,
        status: naFila ? 'LISTA_ESPERA' : 'AGUARDANDO_EQUIPE',
        prazoEm: naFila ? null : novoPrazo(agora),
        conviteToken,
        emergenciaNome: dto.emergenciaNome?.trim() || null,
        emergenciaTelefone: dto.emergenciaTelefone?.trim() || null,
        aceiteImagem: dto.aceiteImagem,
        integrantes: {
          create: integrantes.map(({ tokenAutorizacao: _t, ...i }, idx) => ({ ...i, ordem: idx + 1 })),
        },
      });

      await this.estado.registrar(tx, inscricao.id, 'criada', 'Inscrição enviada');
      if (naFila) {
        await this.estado.registrar(tx, inscricao.id, 'status', 'Na lista de espera');
      }
      await this.estado.recalcular(tx, inscricao.id, agora);

      for (const i of integrantes) {
        if (i.tokenAutorizacao) {
          avisos.push(this.avisoAutorizacao(i, prova(categoria), responsavel.nomeCompleto));
        }
      }
      const atual = await tx.inscricao.findUniqueOrThrow({ where: { id: inscricao.id } });
      return {
        id: atual.id,
        protocolo: atual.protocolo,
        status: atual.status.toLowerCase() as StatusInscricao,
        ...(naFila ? { posicaoEspera: await this.estado.posicaoNaFila(tx, atual) } : {}),
        ...(conviteToken ? { conviteToken } : {}),
      };
    });

    await this.enviar(avisos);
    return criada;
  }

  // ---------- acompanhar ----------

  async listarMinhas(usuarioId: string): Promise<InscricaoResumo[]> {
    await this.recalcularAtivas(this.estado.filtroParticipante(usuarioId));
    const lista = await this.prisma.inscricao.findMany({
      where: this.estado.filtroParticipante(usuarioId),
      include: INCLUIR_INSCRICAO,
      orderBy: { createdAt: 'desc' },
    });
    return Promise.all(lista.map((i) => this.estado.resumo(this.prisma, i, usuarioId)));
  }

  async buscarMinha(usuarioId: string, id: string): Promise<InscricaoDetalhe> {
    await this.daPessoa(usuarioId, id);
    await this.recalcularAtivas({ id });
    const inscricao = await this.daPessoa(usuarioId, id);
    return this.estado.detalhe(this.prisma, inscricao, usuarioId);
  }

  // ---------- documentos ----------

  /**
   * Envia um documento exigido de um integrante. O responsável envia os dele, dos dependentes e dos menores sem conta;
   * um adulto com conta envia só os próprios. Reaproveitável vai para o perfil do dono e vale nas outras inscrições.
   */
  async enviarDocumento(
    usuarioId: string,
    id: string,
    integranteId: string,
    tipoSlug: string,
    arquivo: ArquivoRecebido | undefined,
  ): Promise<DocumentoExigido[]> {
    if (!arquivo?.buffer?.length) throw new BadRequestException('Selecione o arquivo do documento.');
    const inscricao = await this.daPessoa(usuarioId, id);
    if (!estaAtiva(inscricao.status)) {
      throw new BadRequestException('Esta inscrição não recebe mais documentos.');
    }
    const integrante = inscricao.integrantes.find((i) => i.id === integranteId);
    if (!integrante) throw new NotFoundException('Atleta não encontrado nesta inscrição.');
    const proprio = integrante.userId === usuarioId;
    const doResponsavel = inscricao.userId === usuarioId && !integrante.userId;
    if (!proprio && !doResponsavel) {
      throw new ForbiddenException('Cada atleta com conta envia os próprios documentos.');
    }
    const tipo = tiposExigidos(inscricao.categoria).find((t) => t.slug === tipoSlug);
    if (!tipo) throw new NotFoundException('Este documento não é pedido nesta modalidade.');

    await this.documentos.gravar(
      {
        donoChave: donoChaveDoIntegrante(integrante),
        tipoId: tipo.id,
        escopo: tipo.reaproveitavel ? 'PERFIL' : inscricao.id,
        usuarioId: integrante.userId,
        dependenteId: integrante.dependenteId,
        cpfAvulso: integrante.userId || integrante.dependenteId ? null : integrante.cpf,
      },
      arquivo,
    );

    const agora = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.estado.registrar(tx, inscricao.id, 'documento', `${tipo.nome} de ${integrante.nomeCompleto} enviado`);
      await this.recalcularDoDono(tx, donoChaveDoIntegrante(integrante), inscricao.id, agora);
    });

    const docs = await this.estado.documentosPorDono(this.prisma, inscricao);
    return documentosExigidos(
      tiposExigidos(inscricao.categoria),
      docs.get(donoChaveDoIntegrante(integrante)) ?? [],
      inscricao.id,
    );
  }

  /** Um documento do perfil vale em várias inscrições: recalcula todas as ativas daquela pessoa. */
  async recalcularDoDono(
    tx: Prisma.TransactionClient,
    donoChave: string,
    inscricaoAtualId: string | null,
    agora: Date,
  ) {
    const ids = await tx.inscricao.findMany({
      where: { status: { in: STATUS_ATIVOS }, integrantes: { some: filtroIntegranteDoDono(donoChave) } },
      select: { id: true },
    });
    const todos = new Set(ids.map((i) => i.id));
    // O escopo de um documento pode ser o id de uma matrícula (etapa 4): só entra se for mesmo uma inscrição.
    if (inscricaoAtualId && !todos.has(inscricaoAtualId)) {
      const existe = await tx.inscricao.findUnique({ where: { id: inscricaoAtualId }, select: { id: true } });
      if (existe) todos.add(inscricaoAtualId);
    }
    for (const id of todos) await this.estado.recalcular(tx, id, agora);
  }

  /**
   * Recalcula as inscrições ativas antes de mostrar: um documento enviado pelo perfil (ou trocado depois de aprovado)
   * muda a situação mesmo sem ter passado pela inscrição.
   */
  async recalcularAtivas(filtro: Prisma.InscricaoWhereInput, agora: Date = new Date()) {
    const ativas = await this.prisma.inscricao.findMany({
      where: { ...filtro, status: { in: STATUS_QUE_OCUPAM_VAGA } },
      select: { id: true },
    });
    if (!ativas.length) return;
    await this.prisma.$transaction(async (tx) => {
      for (const { id } of ativas) await this.estado.recalcular(tx, id, agora);
    });
  }

  // ---------- ações do responsável ----------

  /** Gera outro link de convite; o anterior para de valer. */
  async gerarConvite(usuarioId: string, id: string): Promise<{ conviteToken: string }> {
    const inscricao = await this.doResponsavel(usuarioId, id);
    if (formatoDaCategoria(inscricao.categoria.atletasMax) === 'individual') {
      throw new BadRequestException('Inscrição individual não tem convite.');
    }
    this.exigirAtiva(inscricao);
    const conviteToken = gerarToken().cru;
    await this.prisma.$transaction(async (tx) => {
      await tx.inscricao.update({ where: { id }, data: { conviteToken } });
      await this.estado.registrar(tx, id, 'convite', 'Link de convite trocado');
    });
    return { conviteToken };
  }

  /** Acrescenta um dependente ou menor depois de criada (também serve para trocar alguém que saiu). */
  async adicionarIntegrante(usuarioId: string, id: string, item: IntegranteNovoDto): Promise<InscricaoDetalhe> {
    const agora = new Date();
    const avisos: Aviso[] = [];
    await this.prisma.$transaction(async (tx) => {
      // Trava a categoria (a conferência de CPF repetido vale para a categoria toda), na mesma ordem de criar e do
      // convite: categoria e depois inscrição. A categoria de uma inscrição nunca muda, então dá para ler antes.
      const ref = await tx.inscricao.findUnique({ where: { id }, select: { categoriaId: true } });
      if (!ref) throw new NotFoundException('Inscrição não encontrada.');
      await this.estado.travarCategoria(tx, ref.categoriaId);
      await this.estado.travarInscricao(tx, id);
      const inscricao = await this.doResponsavel(usuarioId, id, tx);
      this.exigirAtiva(inscricao);
      const categoria = inscricao.categoria;
      if (inscricao.integrantes.length >= categoria.atletasMax) {
        throw new BadRequestException('A equipe já está completa.');
      }
      const novo = await this.validarIntegrante(tx, usuarioId, item, categoria, anoReferencia(categoria), agora);
      this.conferirCpfsRepetidos([...inscricao.integrantes, novo]);
      await this.conferirCpfsNaCategoria(tx, categoria.id, [novo.cpf], id);
      const ordem = Math.max(0, ...inscricao.integrantes.map((i) => i.ordem)) + 1;
      const { tokenAutorizacao: _t, ...dados } = novo;
      await tx.integranteInscricao.create({ data: { ...dados, ordem, inscricaoId: id } });
      await this.estado.registrar(tx, id, 'entrou', `${novo.nomeCompleto} entrou na equipe`);
      await this.estado.recalcular(tx, id, agora);
      if (novo.tokenAutorizacao) {
        avisos.push(this.avisoAutorizacao(novo, prova(categoria), inscricao.user.nomeCompleto));
      }
    });
    await this.enviar(avisos);
    return this.buscarMinha(usuarioId, id);
  }

  async removerIntegrante(usuarioId: string, id: string, integranteId: string): Promise<InscricaoDetalhe> {
    const agora = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.estado.travarInscricao(tx, id);
      const inscricao = await this.doResponsavel(usuarioId, id, tx);
      this.exigirAtiva(inscricao);
      const integrante = inscricao.integrantes.find((i) => i.id === integranteId);
      if (!integrante) throw new NotFoundException('Atleta não encontrado nesta inscrição.');
      if (integrante.ehResponsavel) {
        throw new BadRequestException('Você não pode se remover. Para desistir, cancele a inscrição.');
      }
      await tx.integranteInscricao.delete({ where: { id: integranteId } });
      await this.estado.registrar(tx, id, 'saiu', `${integrante.nomeCompleto} saiu da equipe`);
      await this.estado.recalcular(tx, id, agora);
    });
    return this.buscarMinha(usuarioId, id);
  }

  /** Manda de novo o link de autorização para o responsável legal de um menor (o link antigo para de valer). */
  async reenviarAutorizacao(usuarioId: string, id: string, integranteId: string): Promise<void> {
    const inscricao = await this.doResponsavel(usuarioId, id);
    this.exigirAtiva(inscricao);
    const integrante = inscricao.integrantes.find((i) => i.id === integranteId);
    if (!integrante || integrante.situacao !== 'AGUARDANDO_AUTORIZACAO' || !integrante.responsavelEmail) {
      throw new BadRequestException('Este atleta não está esperando autorização.');
    }
    const token = gerarToken();
    await this.prisma.integranteInscricao.update({
      where: { id: integranteId },
      data: { autorizacaoTokenHash: token.hash },
    });
    await this.enviar([
      this.avisoAutorizacao(
        { ...integrante, tokenAutorizacao: token.cru },
        prova(inscricao.categoria),
        inscricao.user.nomeCompleto,
      ),
    ]);
  }

  async cancelar(usuarioId: string, id: string, motivo?: string): Promise<InscricaoDetalhe> {
    const agora = new Date();
    const promovidas = await this.prisma.$transaction(async (tx) => {
      const ref = await this.doResponsavel(usuarioId, id, tx);
      await this.estado.travarCategoria(tx, ref.categoriaId);
      const inscricao = await this.estado.carregar(tx, id);
      if (!estaAtiva(inscricao.status)) throw new BadRequestException('Esta inscrição já foi encerrada.');
      const ocupavaVaga = STATUS_QUE_OCUPAM_VAGA.includes(inscricao.status);
      await this.encerrar(tx, id, motivo?.trim() || 'Cancelada pelo responsável', agora);
      return ocupavaVaga ? this.fila.preencherVagas(tx, inscricao.categoriaId, agora) : [];
    });
    await this.fila.avisarPromovidos(promovidas);
    return this.buscarMinha(usuarioId, id);
  }

  async sairDaEquipe(usuarioId: string, id: string): Promise<void> {
    const agora = new Date();
    let aviso: Aviso | null = null;
    await this.prisma.$transaction(async (tx) => {
      await this.estado.travarInscricao(tx, id);
      const inscricao = await this.estado.carregar(tx, id);
      if (inscricao.userId === usuarioId) {
        throw new BadRequestException('Você é o responsável pela inscrição. Para desistir, cancele a inscrição.');
      }
      const integrante = inscricao.integrantes.find((i) => i.userId === usuarioId);
      if (!integrante) throw new NotFoundException('Inscrição não encontrada.');
      if (integrante.ehResponsavel) {
        throw new BadRequestException('Você é o responsável pela inscrição. Para desistir, cancele a inscrição.');
      }
      this.exigirAtiva(inscricao);
      await tx.integranteInscricao.delete({ where: { id: integrante.id } });
      await this.estado.registrar(tx, id, 'saiu', `${integrante.nomeCompleto} saiu da equipe`);
      const resultado = await this.estado.recalcular(tx, id, agora);
      aviso = {
        para: inscricao.user.email,
        nome: inscricao.user.nomeCompleto,
        assunto: `${integrante.nomeCompleto} saiu da sua equipe`,
        paragrafos: [
          `${integrante.nomeCompleto} saiu da equipe na inscrição ${inscricao.protocolo}.`,
          ...(resultado.novo === 'AGUARDANDO_EQUIPE'
            ? ['A inscrição voltou a aguardar atletas porque a equipe ficou abaixo do mínimo.']
            : []),
        ],
        caminho: `/minha-conta/inscricoes/${id}`,
        rotuloLink: 'Ver a inscrição',
      };
    });
    if (aviso) await this.mail.avisar(aviso);
  }

  /** Quem estava na fila confirma a vaga que abriu (dentro das 48 h): começa o prazo de 7 dias. */
  async confirmarVaga(usuarioId: string, id: string): Promise<InscricaoDetalhe> {
    const agora = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.estado.travarInscricao(tx, id);
      const inscricao = await this.doResponsavel(usuarioId, id, tx);
      if (!inscricao.filaConfirmarAte || !estaAtiva(inscricao.status)) {
        throw new BadRequestException('Não há vaga esperando confirmação nesta inscrição.');
      }
      if (inscricao.filaConfirmarAte < agora) {
        throw new BadRequestException('O prazo para confirmar a vaga acabou.');
      }
      // Sem a espera da fila e sem prazo, o recálculo começa os 7 dias se ainda falta algo.
      await tx.inscricao.update({ where: { id }, data: { filaConfirmarAte: null, prazoEm: null } });
      await this.estado.registrar(tx, id, 'vaga_confirmada', 'Vaga confirmada');
      await this.estado.recalcular(tx, id, agora);
    });
    return this.buscarMinha(usuarioId, id);
  }

  /** Cancela (pelo responsável, pelo prazo ou pela fila). Não promove a fila: quem chama decide. */
  async encerrar(tx: Prisma.TransactionClient, id: string, motivo: string, agora: Date) {
    await tx.inscricao.update({
      where: { id },
      data: {
        status: 'CANCELADA',
        motivoCancelamento: motivo.slice(0, 300),
        canceladaEm: agora,
        prazoEm: null,
        filaConfirmarAte: null,
        conviteToken: null,
      },
    });
    await tx.integranteInscricao.updateMany({
      where: { inscricaoId: id },
      data: { autorizacaoTokenHash: null },
    });
    await this.estado.registrar(tx, id, 'cancelada', `Inscrição cancelada: ${motivo}`);
  }

  // ---------- apoio ----------

  /** Inscrição em que a pessoa participa (responsável ou integrante com conta); 404 para as outras. */
  private async daPessoa(usuarioId: string, id: string): Promise<InscricaoCompleta> {
    const inscricao = await this.prisma.inscricao.findFirst({
      where: { id, ...this.estado.filtroParticipante(usuarioId) },
      select: { id: true },
    });
    if (!inscricao) throw new NotFoundException('Inscrição não encontrada.');
    return this.estado.carregar(this.prisma, id);
  }

  /** Só o responsável (quem fez a inscrição) altera. Integrante recebe 403; quem não participa, 404. */
  private async doResponsavel(
    usuarioId: string,
    id: string,
    tx: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<InscricaoCompleta> {
    const inscricao = await tx.inscricao.findFirst({
      where: { id, ...this.estado.filtroParticipante(usuarioId) },
      select: { userId: true },
    });
    if (!inscricao) throw new NotFoundException('Inscrição não encontrada.');
    if (inscricao.userId !== usuarioId) {
      throw new ForbiddenException('Só quem fez a inscrição pode alterar.');
    }
    return this.estado.carregar(tx, id);
  }

  private exigirAtiva(inscricao: { status: InscricaoCompleta['status'] }) {
    if (!estaAtiva(inscricao.status)) throw new BadRequestException('Esta inscrição já foi encerrada.');
  }

  private async categoriaParaInscrever(tx: Prisma.TransactionClient, id: string, agora: Date) {
    const categoria = await tx.categoria.findUniqueOrThrow({
      where: { id },
      include: {
        modalidade: {
          include: {
            evento: true,
            documentos: { include: { tipo: true }, orderBy: { ordem: 'asc' } },
          },
        },
      },
    });
    if (!categoria.modalidade.ativa || !categoria.modalidade.evento.publicado) {
      throw new NotFoundException('Categoria não encontrada.');
    }
    if (!estaComInscricoesEfetivamenteAbertas(categoria, agora, categoria.modalidade.evento)) {
      throw new BadRequestException('As inscrições desta categoria não estão abertas.');
    }
    return categoria;
  }

  private conferirIdade(
    nome: string,
    nascimento: Date,
    categoria: { idadeMinima: number | null; idadeMaxima: number | null },
    ano: number,
  ) {
    const erro = cabeNaCategoria(nome, nascimento, categoria, ano);
    if (erro) throw new BadRequestException(erro);
  }

  private async validarIntegrante(
    tx: Prisma.TransactionClient,
    usuarioId: string,
    item: IntegranteNovoDto,
    categoria: { idadeMinima: number | null; idadeMaxima: number | null },
    ano: number,
    agora: Date,
  ): Promise<IntegranteValidado> {
    if (item.tipo === 'dependente') {
      const dep = await tx.dependente.findFirst({
        where: { id: item.dependenteId, responsavelId: usuarioId },
      });
      if (!dep) throw new NotFoundException('Dependente não encontrado.');
      this.conferirIdade(dep.nomeCompleto, dep.dataNascimento, categoria, ano);
      return {
        situacao: 'CONFIRMADO',
        ehResponsavel: false,
        userId: null,
        dependenteId: dep.id,
        nomeCompleto: dep.nomeCompleto,
        cpf: dep.cpf,
        dataNascimento: dep.dataNascimento,
        camiseta: item.camiseta ?? null,
        responsavelEmail: null,
        responsavelNome: null,
        // O próprio responsável da inscrição é o responsável do dependente: a autorização é dada aqui.
        autorizacaoTokenHash: null,
        autorizadoEm: agora,
      };
    }

    const nome = item.nome!.trim();
    if (!validarCpf(item.cpf ?? '')) throw new BadRequestException(`CPF inválido para ${nome}.`);
    const nascimento = parseDataNascimentoUtc(item.nascimento!);
    if (calcularIdadeExataEmData(nascimento, agora) >= 18) {
      throw new BadRequestException(`${nome} é maior de idade: mande o link de convite da equipe para entrar com a própria conta.`);
    }
    this.conferirIdade(nome, nascimento, categoria, ano);
    const token = gerarToken();
    return {
      situacao: 'AGUARDANDO_AUTORIZACAO',
      ehResponsavel: false,
      userId: null,
      dependenteId: null,
      nomeCompleto: nome,
      cpf: limparCpf(item.cpf!),
      dataNascimento: nascimento,
      camiseta: item.camiseta ?? null,
      responsavelEmail: item.responsavelEmail!.trim().toLowerCase(),
      responsavelNome: item.responsavelNome?.trim() || null,
      autorizacaoTokenHash: token.hash,
      autorizadoEm: null,
      tokenAutorizacao: token.cru,
    };
  }

  private conferirCpfsRepetidos(integrantes: { cpf: string }[]) {
    const cpfs = integrantes.map((i) => i.cpf);
    if (new Set(cpfs).size !== cpfs.length) {
      throw new BadRequestException('A mesma pessoa aparece duas vezes na equipe.');
    }
  }

  /** Ninguém (pelo CPF) em duas inscrições ativas da mesma categoria. */
  async conferirCpfsNaCategoria(
    tx: Prisma.TransactionClient | PrismaService,
    categoriaId: string,
    cpfs: string[],
    excetoInscricaoId?: string,
  ) {
    if (cpfs.length === 0) return;
    const repetido = await tx.integranteInscricao.findFirst({
      where: {
        cpf: { in: cpfs },
        inscricao: {
          categoriaId,
          status: { in: STATUS_ATIVOS },
          ...(excetoInscricaoId ? { id: { not: excetoInscricaoId } } : {}),
        },
      },
      select: { nomeCompleto: true },
    });
    if (repetido) {
      throw new ConflictException(`${repetido.nomeCompleto} já está inscrito(a) nesta categoria.`);
    }
  }

  private async criarComProtocolo(
    tx: Prisma.TransactionClient,
    ano: number,
    dados: Omit<Prisma.InscricaoUncheckedCreateInput, 'protocolo'>,
  ) {
    for (let tentativa = 0; tentativa < MAX_TENTATIVAS_PROTOCOLO; tentativa += 1) {
      try {
        return await tx.inscricao.create({
          data: { ...dados, protocolo: this.gerarProtocolo(ano) },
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

  private gerarProtocolo(ano: number): string {
    const bytes = crypto.randomBytes(6);
    let sufixo = '';
    for (let i = 0; i < 6; i += 1) sufixo += PROTOCOLO_ALFABETO[bytes[i] % PROTOCOLO_ALFABETO.length];
    return `FV${String(ano).slice(-2)}-${sufixo}`;
  }

  private avisoAutorizacao(
    i: { nomeCompleto: string; responsavelEmail: string | null; responsavelNome: string | null; tokenAutorizacao?: string },
    nomeProva: string,
    quemInscreveu: string,
  ): Aviso {
    return {
      para: i.responsavelEmail!,
      nome: i.responsavelNome ?? 'responsável',
      assunto: `Autorize a inscrição de ${i.nomeCompleto}`,
      paragrafos: [
        `${quemInscreveu} inscreveu ${i.nomeCompleto} em ${nomeProva}.`,
        'Como é menor de idade, a inscrição só segue com a sua autorização. Abra o link, confira os dados e autorize.',
      ],
      caminho: `/autorizacao?token=${encodeURIComponent(i.tokenAutorizacao!)}`,
      rotuloLink: 'Autorizar a inscrição',
    };
  }

  private async enviar(avisos: Aviso[]) {
    for (const a of avisos) await this.mail.avisar(a);
  }
}
