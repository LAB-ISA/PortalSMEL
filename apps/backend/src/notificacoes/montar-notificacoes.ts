import { Notificacao, NotificacoesDaConta } from '@festival-de-verao/shared-types';

const FUSO = 'America/Sao_Paulo';
/** Até quanto tempo atrás a central mostra. */
export const JANELA_DIAS = 60;
/** Quantas notificações a central devolve, no máximo. */
export const LIMITE = 40;
/** Prazo de documentos e de vaga "vencendo": faltam menos de 48 horas. */
const URGENTE_MS = 48 * 3_600_000;

const DIA = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' });
const HORA = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
const DIA_MES = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' });

/** O dia em Saquarema, como AAAA-MM-DD. */
export const diaEmSaquarema = (d: Date) => DIA.format(d);
/** Meia-noite de um dia AAAA-MM-DD em Saquarema (sem horário de verão desde 2019). */
const meiaNoite = (dia: string) => new Date(`${dia}T00:00:00-03:00`);
const somarDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const prazo = (d: Date) => `${DIA_MES.format(d)} às ${HORA.format(d)}`;

export interface InscricaoParaNotificar {
  id: string;
  protocolo: string;
  /** Valor do enum InscricaoStatus (CONFIRMADA, PENDENTE_DOCUMENTOS...). */
  status: string;
  createdAt: Date;
  prazoEm: Date | null;
  filaConfirmarAte: Date | null;
  /** Quem está vendo é o responsável (e não um integrante que entrou pelo link). */
  souResponsavel: boolean;
  categoria: {
    id: string;
    nome: string;
    dataHoraInicio: Date | null;
    modalidade: { id: string; nome: string; local: string; horarioResumo: string; dataProva: Date | null };
  };
  historico: { id: string; tipo: string; descricao: string; createdAt: Date }[];
}

export interface DocumentoParaNotificar {
  id: string;
  tipo: string;
  /** Nome do dependente, quando o documento é dele. */
  dependente: string | null;
  status: string;
  motivoRecusa: string | null;
  avaliadoEm: Date | null;
  /** "PERFIL" ou o id da inscrição. */
  escopo: string;
}

export interface AvisoParaNotificar {
  id: string;
  assunto: string;
  mensagem: string;
  createdAt: Date;
  modalidadeId: string;
  categoriaId: string | null;
  incluiuListaEspera: boolean;
}

export interface DadosDasNotificacoes {
  inscricoes: InscricaoParaNotificar[];
  documentos: DocumentoParaNotificar[];
  avisos: AvisoParaNotificar[];
  lidasAte: Date | null;
}

const INATIVAS = new Set(['CANCELADA', 'RECUSADA']);

/** Primeira frase do texto, sem passar de `max` caracteres. */
function resumir(texto: string, max = 160): string {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  return limpo.length <= max ? limpo : `${limpo.slice(0, max - 1).trimEnd()}…`;
}

/** O que o histórico da inscrição tem de interessante para a pessoa (o que ela mesma fez fica de fora). */
function doHistorico(
  h: InscricaoParaNotificar['historico'][number],
  i: InscricaoParaNotificar,
): Pick<Notificacao, 'tipo' | 'titulo' | 'detalhe'> | null {
  const onde = `${i.categoria.modalidade.nome} · ${i.categoria.nome}`;
  if (h.tipo === 'status') {
    if (h.descricao === 'Inscrição confirmada') return { tipo: 'inscricao', titulo: 'Inscrição confirmada', detalhe: `${onde}. Sua vaga está garantida.` };
    if (h.descricao === 'Inscrição recusada') return { tipo: 'inscricao', titulo: 'Inscrição recusada', detalhe: onde };
    if (h.descricao === 'Na lista de espera') return { tipo: 'inscricao', titulo: 'Você está na lista de espera', detalhe: `${onde}. Avisamos quando abrir uma vaga.` };
    return null;
  }
  if (h.tipo === 'cancelada') {
    const motivo = h.descricao.replace(/^Inscrição cancelada:\s*/, '');
    return { tipo: 'inscricao', titulo: 'Inscrição cancelada', detalhe: `${onde}. Motivo: ${resumir(motivo, 120)}` };
  }
  if (h.tipo === 'entrou' && i.souResponsavel) return { tipo: 'equipe', titulo: 'Novo integrante na equipe', detalhe: `${resumir(h.descricao, 120)} (${onde})` };
  if (h.tipo === 'autorizado') return { tipo: 'equipe', titulo: 'Autorização recebida', detalhe: `${resumir(h.descricao, 120)} (${onde})` };
  if (h.tipo === 'documento' && h.descricao.startsWith('A modalidade passou a pedir')) {
    return { tipo: 'documentos', titulo: 'Novo documento pedido', detalhe: `${resumir(h.descricao, 120)} (${onde})` };
  }
  return null;
}

/**
 * Monta a central de notificações a partir do que já está no banco: o dia da prova (hoje e amanhã), documentos
 * pendentes com prazo, vaga aberta na lista de espera, mudanças da inscrição, documentos avaliados e avisos da
 * Secretaria. Lida = aconteceu antes de "Marcar todas como lidas". As urgentes vêm primeiro; depois, da mais nova
 * para a mais antiga.
 */
export function montarNotificacoes(dados: DadosDasNotificacoes, agora: Date): NotificacoesDaConta {
  const limite = agora.getTime() - JANELA_DIAS * 86_400_000;
  const hoje = diaEmSaquarema(agora);
  const amanha = somarDias(hoje, 1);
  const itens: Omit<Notificacao, 'lida'>[] = [];
  const href = (i: InscricaoParaNotificar) => `/minha-conta/inscricoes/${i.id}`;

  for (const i of dados.inscricoes) {
    const m = i.categoria.modalidade;
    const onde = `${m.nome} · ${i.categoria.nome}`;
    const ativa = !INATIVAS.has(i.status);

    // Dia da prova: hoje ou amanhã (quem está só na lista de espera ainda não compete).
    const inicio = i.categoria.dataHoraInicio;
    const diaProva = inicio ? diaEmSaquarema(inicio) : m.dataProva ? m.dataProva.toISOString().slice(0, 10) : null;
    if (ativa && i.status !== 'LISTA_ESPERA' && diaProva && (diaProva === hoje || diaProva === amanha)) {
      const quando = inicio ? `às ${HORA.format(inicio)}` : m.horarioResumo;
      const ehHoje = diaProva === hoje;
      itens.push({
        chave: `prova:${i.id}:${diaProva}:${ehHoje ? 'hoje' : 'amanha'}`,
        tipo: 'prova',
        titulo: ehHoje ? 'Sua prova é hoje' : 'Sua prova é amanhã',
        detalhe: [onde, quando, m.local].filter(Boolean).join(' · '),
        data: meiaNoite(hoje).toISOString(),
        href: href(i),
        acao: 'Ver inscrição',
        urgente: ehHoje,
      });
    }

    // Documentos que faltam, com o prazo. Perto de vencer, volta como nova.
    if (i.status === 'PENDENTE_DOCUMENTOS' && i.prazoEm && i.prazoEm.getTime() > agora.getTime()) {
      const vencendo = i.prazoEm.getTime() - agora.getTime() <= URGENTE_MS;
      const desde = i.historico.filter((h) => h.tipo === 'status' && h.descricao === 'Faltam documentos').at(-1)?.createdAt ?? i.createdAt;
      const data = vencendo ? new Date(Math.max(desde.getTime(), i.prazoEm.getTime() - URGENTE_MS)) : desde;
      itens.push({
        chave: `docs:${i.id}:${i.prazoEm.toISOString()}${vencendo ? ':vencendo' : ''}`,
        tipo: 'documentos',
        titulo: vencendo ? 'O prazo dos documentos está acabando' : 'Faltam documentos na inscrição',
        detalhe: `${onde}. Envie até ${prazo(i.prazoEm)}.`,
        data: data.toISOString(),
        href: `${href(i)}#titulo-equipe`,
        acao: 'Enviar documentos',
        urgente: vencendo,
      });
    }

    // Vaga aberta na lista de espera: só o responsável confirma.
    if (i.filaConfirmarAte && i.souResponsavel && i.filaConfirmarAte.getTime() > agora.getTime()) {
      const quando = i.historico.filter((h) => h.tipo === 'vaga').at(-1)?.createdAt ?? agora;
      itens.push({
        chave: `vaga:${i.id}:${i.filaConfirmarAte.toISOString()}`,
        tipo: 'vaga',
        titulo: 'Abriu uma vaga para você',
        detalhe: `${onde}. Confirme até ${prazo(i.filaConfirmarAte)}.`,
        data: quando.toISOString(),
        href: href(i),
        acao: 'Confirmar vaga',
        urgente: true,
      });
    }

    for (const h of i.historico) {
      const n = doHistorico(h, i);
      if (n) itens.push({ chave: `h:${h.id}`, ...n, data: h.createdAt.toISOString(), href: href(i), urgente: false });
    }
  }

  for (const d of dados.documentos) {
    if (!d.avaliadoEm || (d.status !== 'APROVADO' && d.status !== 'RECUSADO')) continue;
    const de = d.dependente ? ` de ${d.dependente.split(' ')[0]}` : '';
    const recusado = d.status === 'RECUSADO';
    itens.push({
      chave: `doc:${d.id}:${d.avaliadoEm.toISOString()}`,
      tipo: recusado ? 'documento_recusado' : 'documento_aprovado',
      titulo: recusado ? 'Documento recusado' : 'Documento aprovado',
      detalhe: recusado ? `${d.tipo}${de}. Motivo: ${resumir(d.motivoRecusa ?? 'não informado', 120)}` : `${d.tipo}${de}`,
      data: d.avaliadoEm.toISOString(),
      href: d.escopo === 'PERFIL' ? '/minha-conta/documentos' : `/minha-conta/inscricoes/${d.escopo}#titulo-equipe`,
      acao: recusado ? 'Enviar de novo' : undefined,
      urgente: false,
    });
  }

  // Aviso da Secretaria: vale para quem já estava inscrito na modalidade (ou na categoria) quando ele saiu.
  for (const a of dados.avisos) {
    const alvo = dados.inscricoes.find(
      (i) =>
        i.categoria.modalidade.id === a.modalidadeId &&
        (!a.categoriaId || a.categoriaId === i.categoria.id) &&
        !INATIVAS.has(i.status) &&
        (a.incluiuListaEspera || i.status !== 'LISTA_ESPERA') &&
        i.createdAt.getTime() <= a.createdAt.getTime(),
    );
    if (!alvo) continue;
    itens.push({
      chave: `aviso:${a.id}`,
      tipo: 'aviso',
      titulo: `Aviso: ${resumir(a.assunto, 80)}`,
      detalhe: resumir(a.mensagem, 220),
      data: a.createdAt.toISOString(),
      href: href(alvo),
      urgente: false,
    });
  }

  const lidasAte = dados.lidasAte?.getTime() ?? -Infinity;
  const lista = itens
    .filter((n) => {
      const t = Date.parse(n.data);
      return t >= limite && t <= agora.getTime();
    })
    .map((n) => ({ ...n, lida: Date.parse(n.data) <= lidasAte }))
    .sort((a, b) => Number(b.urgente) - Number(a.urgente) || b.data.localeCompare(a.data))
    .slice(0, LIMITE);
  return { itens: lista, naoLidas: lista.filter((n) => !n.lida).length };
}
