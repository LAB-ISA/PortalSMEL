import type {
  Categoria,
  CorOnda,
  Evento,
  Formato,
  GeneroCategoria,
  IconeConteudo,
  IdPictograma,
  Modalidade,
  SituacaoEvento,
  SituacaoModalidade,
} from '@festival-de-verao/shared-types';
import { STATUS_QUE_OCUPAM_VAGA } from '../common/constants/inscricao-vagas.constants';
import {
  estaComInscricoesEfetivamenteAbertas,
  janelaEfetivaDe,
  type JanelaEventoInput,
} from '../common/utils/janela-inscricao.util';
import { hojeISO } from '../common/utils/hoje.util';

export interface CategoriaRow {
  id: string;
  slug: string;
  nome: string;
  descricao: string | null;
  genero: 'MASCULINO' | 'FEMININO' | 'MISTO' | 'LIVRE';
  atletasMin: number;
  atletasMax: number;
  limiteVagas: number;
  idadeMinima: number | null;
  idadeMaxima: number | null;
  inscricoesInicio: Date | null;
  inscricoesFim: Date | null;
  inscricoesAbertas: boolean;
  inscricoes: Array<{ status: string }>;
}

export interface ModalidadeRow {
  id: string;
  slug: string;
  nome: string;
  descricao: string | null;
  local: string;
  dataResumo: string;
  horarioResumo: string;
  dataProva: Date | null;
  contatoNome: string | null;
  cor: string;
  icone: string;
  pictograma: string | null;
  tipo: string;
  imagem: string | null;
  imagemDescricao: string | null;
  categorias: CategoriaRow[];
  documentos: Array<{ ordem: number; tipo: { nome: string } }>;
}

export interface EventoRow {
  id: string;
  slug: string;
  nome: string;
  edicao: string;
  resumo: string;
  periodo: string;
  local: string;
  dataInicio: Date;
  dataFim: Date;
  destaque: boolean;
  publicado: boolean;
  imagem: string | null;
  corPrincipal: string | null;
  corTexto: string | null;
  logo: string | null;
  inscricoesInicio: Date | null;
  inscricoesFim: Date | null;
  modalidades: ModalidadeRow[];
}

export interface ContextoMapper {
  /** Dia de hoje (AAAA-MM-DD, São Paulo). */
  hoje: string;
  /** Instante usado nas janelas de inscrição. */
  agora: Date;
  /** Converte o nome do arquivo da foto em URL. */
  urlImagem: (nome: string | null) => string | null;
}

const OCUPAM_VAGA = new Set<string>(STATUS_QUE_OCUPAM_VAGA);

/** AAAA-MM-DD de uma coluna `@db.Date` (meia-noite UTC). */
function diaISO(data: Date): string {
  return data.toISOString().slice(0, 10);
}

export function faixaEtaria(min: number | null, max: number | null): string {
  const temMin = min !== null && min > 0;
  if (temMin && max !== null) return `${min} a ${max}`;
  if (temMin) return `${min}+`;
  if (max !== null) return `até ${max}`;
  return 'livre';
}

const SEM_JANELA_EVENTO: JanelaEventoInput = { inscricoesInicio: null, inscricoesFim: null };

function categoriaAberta(c: CategoriaRow, agora: Date, evento: JanelaEventoInput): boolean {
  return estaComInscricoesEfetivamenteAbertas(c, agora, evento);
}

export function situacaoModalidade(
  m: Pick<ModalidadeRow, 'categorias'>,
  eventoDataFim: Date,
  hoje: string,
  agora: Date = new Date(),
  janelaEvento: JanelaEventoInput = SEM_JANELA_EVENTO,
): SituacaoModalidade {
  if (m.categorias.some((c) => categoriaAberta(c, agora, janelaEvento))) return 'aberta';
  const eventoAcabou = diaISO(eventoDataFim) < hoje;
  const todasVencidas =
    m.categorias.length > 0 &&
    m.categorias.every((c) => {
      const fim = janelaEfetivaDe(c, janelaEvento).fechaEm;
      return fim !== null && new Date(fim).getTime() < agora.getTime();
    });
  return eventoAcabou || todasVencidas ? 'encerrada' : 'em_breve';
}

export function situacaoEvento(
  e: Pick<EventoRow, 'dataFim' | 'modalidades'> & Partial<JanelaEventoInput>,
  hoje: string,
  agora: Date = new Date(),
): SituacaoEvento {
  if (diaISO(e.dataFim) < hoje) return 'encerrado';
  const aberto = e.modalidades.some((m) =>
    m.categorias.some((c) => categoriaAberta(c, agora, janelaDoEvento(e))),
  );
  return aberto ? 'aberto' : 'em_breve';
}

function janelaDoEvento(e: Partial<JanelaEventoInput>): JanelaEventoInput {
  return { inscricoesInicio: e.inscricoesInicio ?? null, inscricoesFim: e.inscricoesFim ?? null };
}

export function mapCategoria(c: CategoriaRow, janelaEvento: JanelaEventoInput = SEM_JANELA_EVENTO): Categoria {
  const janela = janelaEfetivaDe(c, janelaEvento);
  return {
    id: c.id,
    slug: c.slug,
    nome: c.nome,
    descricao: c.descricao ?? '',
    faixaEtaria: faixaEtaria(c.idadeMinima, c.idadeMaxima),
    idadeMinima: c.idadeMinima,
    idadeMaxima: c.idadeMaxima,
    atletasMin: c.atletasMin,
    atletasMax: c.atletasMax,
    genero: c.genero.toLowerCase() as GeneroCategoria,
    vagas: c.limiteVagas,
    inscritos: c.inscricoes.filter((i) => OCUPAM_VAGA.has(i.status)).length,
    listaEspera: c.inscricoes.filter((i) => i.status === 'LISTA_ESPERA').length,
    abreEm: janela.abreEm,
    fechaEm: janela.fechaEm,
    inscricoesAbertas: c.inscricoesAbertas,
  };
}

function formatoDe(atletasMax: number): Formato {
  if (atletasMax <= 1) return 'individual';
  return atletasMax === 2 ? 'dupla' : 'equipe';
}

export function mapModalidade(
  m: ModalidadeRow,
  evento: Pick<EventoRow, 'slug' | 'dataInicio' | 'dataFim'> & Partial<JanelaEventoInput>,
  ctx: ContextoMapper,
): Modalidade {
  const janelaEvento = janelaDoEvento(evento);
  const maximos = m.categorias.map((c) => c.atletasMax);
  const minimos = m.categorias.map((c) => c.atletasMin);
  const idades = m.categorias
    .map((c) => c.idadeMinima)
    .filter((i): i is number => i !== null);
  const atletasMax = maximos.length ? Math.max(...maximos) : 1;
  return {
    id: m.id,
    slug: m.slug,
    nome: m.nome,
    formato: formatoDe(atletasMax),
    tipo: m.tipo === 'aulao' ? 'aulao' : 'competicao',
    imagem: ctx.urlImagem(m.imagem),
    imagemDescricao: m.imagem ? m.imagemDescricao : null,
    atletasMin: minimos.length ? Math.min(...minimos) : 1,
    atletasMax,
    descricao: m.descricao ?? '',
    local: m.local,
    data: m.dataResumo,
    horario: m.horarioResumo,
    idadeMinima: idades.length ? Math.min(...idades) : 0,
    cor: m.cor as CorOnda,
    icone: m.icone as IconeConteudo,
    pictograma: m.pictograma as IdPictograma | null,
    situacao: situacaoModalidade(m, evento.dataFim, ctx.hoje, ctx.agora, janelaEvento),
    documentos: [...m.documentos]
      .sort((a, b) => a.ordem - b.ordem)
      .map((d) => d.tipo.nome),
    categorias: m.categorias.map((c) => mapCategoria(c, janelaEvento)),
    responsavel: m.contatoNome ?? '',
    eventoSlug: evento.slug,
    dataISO: diaISO(m.dataProva ?? evento.dataInicio),
  };
}

export function mapEvento(e: EventoRow, ctx: ContextoMapper): Evento {
  const janelaEvento = janelaDoEvento(e);
  const fins = e.modalidades
    .flatMap((m) => m.categorias)
    .map((c) => janelaEfetivaDe(c, janelaEvento).fechaEm)
    .filter((d): d is string => d !== null)
    .map((d) => new Date(d));
  if (fins.length === 0 && e.inscricoesFim) fins.push(e.inscricoesFim);
  const ultimoFim = fins.length
    ? new Date(Math.max(...fins.map((d) => d.getTime())))
    : null;
  return {
    id: e.id,
    slug: e.slug,
    nome: e.nome,
    edicao: e.edicao,
    resumo: e.resumo,
    periodo: e.periodo,
    local: e.local,
    inscricoesAte: ultimoFim ? hojeISO(ultimoFim) : null,
    abreEm: e.inscricoesInicio ? e.inscricoesInicio.toISOString() : null,
    fechaEm: e.inscricoesFim ? e.inscricoesFim.toISOString() : null,
    dataInicio: diaISO(e.dataInicio),
    dataFim: diaISO(e.dataFim),
    situacao: situacaoEvento(e, ctx.hoje, ctx.agora),
    destaque: e.destaque,
    publicado: e.publicado,
    imagem: ctx.urlImagem(e.imagem),
    identidade:
      e.corPrincipal && e.corTexto
        ? { corPrincipal: e.corPrincipal, corTexto: e.corTexto, logo: e.logo }
        : null,
    modalidades: e.modalidades.map((m) => mapModalidade(m, e, ctx)),
  };
}
