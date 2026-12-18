import type { Placar, Placares } from './chaveamento';
import type { PontosSet } from './sets';

/**
 * Registro de cada partida do placar: estado, versão (contra sobrescrita entre duas pessoas), hora de finalização e o
 * histórico de alterações. O placar em si continua no bloco `placares` do chaveamento, que a chave e os Resultados
 * usam; o registro anda junto, gravado na mesma transação.
 */

/**
 * Estados da partida. `em_andamento` e `pausada` têm placar parcial; `finalizada` tem o resultado; `em_revisao` é uma
 * partida finalizada com pedido de correção aguardando o Administrador (o resultado anterior continua valendo).
 */
export const ESTADOS_PARTIDA = ['programada', 'em_andamento', 'pausada', 'finalizada', 'em_revisao'] as const;
export type EstadoPartida = (typeof ESTADOS_PARTIDA)[number];

export const ROTULO_ESTADO_PARTIDA: Record<EstadoPartida, string> = {
  programada: 'Programada',
  em_andamento: 'Em andamento',
  pausada: 'Pausada',
  finalizada: 'Finalizada',
  em_revisao: 'Em revisão',
};

/**
 * O que aconteceu com o placar. `importado` = placar lançado antes do registro existir (sem hora conhecida).
 * `parcial` = placar da partida em andamento; cliques seguidos da mesma pessoa ficam numa linha só.
 * `finalizado` = o parcial virou resultado (a partida acabou).
 */
export const TIPOS_ALTERACAO_PLACAR = [
  'importado',
  'lancado',
  'parcial',
  'finalizado',
  'corrigido',
  'apagado',
  'iniciado',
  'pausado',
  'retomado',
  'assumido',
  'liberado',
  'correcao_solicitada',
  'correcao_aprovada',
  'correcao_recusada',
] as const;
export type TipoAlteracaoPlacar = (typeof TIPOS_ALTERACAO_PLACAR)[number];

export const ROTULO_ALTERACAO_PLACAR: Record<TipoAlteracaoPlacar, string> = {
  importado: 'Placar anterior ao histórico',
  lancado: 'Placar lançado',
  parcial: 'Placar parcial',
  finalizado: 'Partida finalizada',
  corrigido: 'Placar corrigido',
  apagado: 'Placar apagado',
  iniciado: 'Partida iniciada',
  pausado: 'Partida pausada',
  retomado: 'Partida retomada',
  assumido: 'Controle assumido',
  liberado: 'Controle liberado',
  correcao_solicitada: 'Correção solicitada',
  correcao_aprovada: 'Correção aprovada',
  correcao_recusada: 'Correção recusada',
};

/** Operações do Controle de Partidas (o placar em si é salvo à parte). */
export const ACOES_PARTIDA = [
  'iniciar',
  'pausar',
  'retomar',
  'finalizar',
  'assumir',
  'liberar',
  'solicitar_correcao',
  'aprovar_correcao',
  'recusar_correcao',
] as const;
export type AcaoPartida = (typeof ACOES_PARTIDA)[number];

/** Sem sinal do responsável por este tempo, outro Gestor da modalidade pode assumir a partida. */
export const SEM_SINAL_APOS_MS = 60_000;

/** Quem está conduzindo a partida (ou conduziu, quando já finalizada). */
export interface ResponsavelPartida {
  id: string;
  nome: string;
  desde: string | null;
  /** O aparelho do responsável não dá sinal há mais de SEM_SINAL_APOS_MS. */
  semSinal: boolean;
}

/** Pedido de correção aguardando o Administrador. */
export interface CorrecaoPendente {
  placar: Placar;
  motivo: string;
  por: string;
  em: string;
}

/**
 * Estado que vale para a partida. O placar do bloco manda (vale também para placares antigos, sem registro); o
 * registro distingue pausada de em andamento e em revisão de finalizada.
 */
export function estadoAtual(registrado: string | null | undefined, placar: Placar | null | undefined): EstadoPartida {
  if (!placar) return 'programada';
  if (placarFinal(placar)) return registrado === 'em_revisao' ? 'em_revisao' : 'finalizada';
  return registrado === 'pausada' ? 'pausada' : 'em_andamento';
}

/** Situação de uma partida no painel: a versão que a tela precisa mandar de volta ao salvar. */
export interface RegistroPartida {
  versao: number;
  estado: EstadoPartida;
  /** Hora real em que o placar foi lançado. Null quando não se sabe (placar antigo) ou ainda não acabou. */
  finalizadaEm: string | null;
  /** Placar lançado antes do registro existir: a hora de finalização é desconhecida e não é inventada. */
  semHorario: boolean;
  atualizadoPor: string | null;
  atualizadoEm: string | null;
  iniciadaEm: string | null;
  responsavel: ResponsavelPartida | null;
  correcao: CorrecaoPendente | null;
}

/** Registro das partidas da categoria, pelo id da partida. Partida sem registro = versão 0, sem placar. */
export type RegistrosPartidas = Record<string, RegistroPartida>;

/** Uma linha do histórico do placar (só administração e gestor da modalidade veem). */
export interface AlteracaoPlacar {
  id: string;
  partidaId: string;
  partidaRotulo: string;
  tipo: TipoAlteracaoPlacar;
  antes: Placar | null;
  depois: Placar | null;
  versao: number;
  adminNome: string;
  origem: string;
  em: string;
  estadoAntes: EstadoPartida | null;
  estadoDepois: EstadoPartida | null;
  motivo: string | null;
}

/** Resposta 409 quando outra pessoa mexeu na partida depois que a tela foi aberta. */
export interface ConflitoPlacar {
  statusCode: 409;
  message: string;
  conflito: {
    partidaId: string;
    versao: number;
    placar: Placar | null;
    por: string | null;
    em: string | null;
  };
}

/** Placar que encerra a partida. `finalizada: false` é o parcial de uma partida em andamento; ausente = encerrada. */
export function placarFinal(p: Placar | null | undefined): boolean {
  return !!p && p.finalizada !== false;
}

/** "21 x 18", com o desempate entre parênteses e "(parcial)" na partida em andamento; "sem placar" quando não há. */
export function textoDoPlacar(p: Placar | null | undefined): string {
  if (!p) return 'sem placar';
  const base = `${p.a} x ${p.b}`;
  const sets = [...(p.sets ?? []), ...(p.atual ? [p.atual] : [])].map((s) => `${s.a}-${s.b}`).join(', ');
  const comSets = sets ? `${base} (${sets})` : base;
  const comDesempate = p.penaltis ? `${comSets} (desempate ${p.penaltis.a} x ${p.penaltis.b})` : comSets;
  return placarFinal(p) ? comDesempate : `${comDesempate} (parcial)`;
}

const setsIguais = (x: PontosSet | null | undefined, y: PontosSet | null | undefined) => (x?.a ?? null) === (y?.a ?? null) && (x?.b ?? null) === (y?.b ?? null);

export function placaresIguais(x: Placar | null | undefined, y: Placar | null | undefined): boolean {
  if (!x || !y) return !x && !y;
  const px = x.penaltis ?? null;
  const py = y.penaltis ?? null;
  return (
    x.a === y.a &&
    x.b === y.b &&
    placarFinal(x) === placarFinal(y) &&
    (x.desempate ?? null) === (y.desempate ?? null) &&
    (x.sets?.length ?? 0) === (y.sets?.length ?? 0) &&
    (x.sets ?? []).every((s, i) => setsIguais(s, y.sets?.[i])) &&
    setsIguais(x.atual, y.atual) &&
    (px === null ? py === null : py !== null && px.a === py.a && px.b === py.b)
  );
}

/** Que operação é esta, comparando o placar de antes com o novo. Null quando nada muda. */
export function tipoDaAlteracao(antes: Placar | null, depois: Placar | null): Exclude<TipoAlteracaoPlacar, 'importado'> | null {
  if (placaresIguais(antes, depois)) return null;
  if (!depois) return 'apagado';
  if (!placarFinal(depois)) return antes && placarFinal(antes) ? 'corrigido' : 'parcial';
  if (!antes) return 'lancado';
  return placarFinal(antes) ? 'corrigido' : 'finalizado';
}

/**
 * Confere o bloco `placares` do chaveamento contra o registro das partidas. Devolve as partidas que não batem: com
 * placar no bloco e sem registro igual (finalizada para placar final, em andamento para parcial), ou registradas como
 * finalizadas ou em andamento sem placar no bloco.
 */
export function divergenciasDoPlacar(
  placares: Placares,
  registros: { partidaId: string; estado: string; placar: Placar | null }[],
): string[] {
  const porPartida = new Map(registros.map((r) => [r.partidaId, r]));
  const erradas = new Set<string>();
  for (const [id, p] of Object.entries(placares)) {
    const r = porPartida.get(id);
    if (!r || r.estado !== estadoAtual(r.estado, p) || !placaresIguais(r.placar, p)) erradas.add(id);
  }
  for (const r of registros) {
    if (r.estado !== 'programada' && !placares[r.partidaId]) erradas.add(r.partidaId);
  }
  return [...erradas].sort();
}
