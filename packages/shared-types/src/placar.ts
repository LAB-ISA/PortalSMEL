import type { Placar, Placares } from './chaveamento';

/**
 * Registro de cada partida do placar: estado, versão (contra sobrescrita entre mesários), hora de finalização e o
 * histórico de alterações. O placar em si continua no bloco `placares` do chaveamento, que a chave e os Resultados
 * usam; o registro anda junto, gravado na mesma transação.
 */

/**
 * Estados da partida. Hoje: `programada`, `em_andamento` (placar parcial lançado, sem finalizar) e `finalizada`.
 * `pausada` e `em_revisao` chegam com o controle de início pelo mesário.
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
export const TIPOS_ALTERACAO_PLACAR = ['importado', 'lancado', 'parcial', 'finalizado', 'corrigido', 'apagado'] as const;
export type TipoAlteracaoPlacar = (typeof TIPOS_ALTERACAO_PLACAR)[number];

export const ROTULO_ALTERACAO_PLACAR: Record<TipoAlteracaoPlacar, string> = {
  importado: 'Placar anterior ao histórico',
  lancado: 'Placar lançado',
  parcial: 'Placar parcial',
  finalizado: 'Partida finalizada',
  corrigido: 'Placar corrigido',
  apagado: 'Placar apagado',
};

/** Situação de uma partida no painel: a versão que o mesário precisa mandar de volta ao salvar. */
export interface RegistroPartida {
  versao: number;
  estado: EstadoPartida;
  /** Hora real em que o placar foi lançado. Null quando não se sabe (placar antigo) ou ainda não acabou. */
  finalizadaEm: string | null;
  /** Placar lançado antes do registro existir: a hora de finalização é desconhecida e não é inventada. */
  semHorario: boolean;
  atualizadoPor: string | null;
  atualizadoEm: string | null;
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
  const comDesempate = p.penaltis ? `${base} (desempate ${p.penaltis.a} x ${p.penaltis.b})` : base;
  return placarFinal(p) ? comDesempate : `${comDesempate} (parcial)`;
}

export function placaresIguais(x: Placar | null | undefined, y: Placar | null | undefined): boolean {
  if (!x || !y) return !x && !y;
  const px = x.penaltis ?? null;
  const py = y.penaltis ?? null;
  return (
    x.a === y.a &&
    x.b === y.b &&
    placarFinal(x) === placarFinal(y) &&
    (x.desempate ?? null) === (y.desempate ?? null) &&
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
    const esperado = placarFinal(p) ? 'finalizada' : 'em_andamento';
    if (!r || r.estado !== esperado || !placaresIguais(r.placar, p)) erradas.add(id);
  }
  for (const r of registros) {
    if ((r.estado === 'finalizada' || r.estado === 'em_andamento') && !placares[r.partidaId]) erradas.add(r.partidaId);
  }
  return [...erradas].sort();
}
