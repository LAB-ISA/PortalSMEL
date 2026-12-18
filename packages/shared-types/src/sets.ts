/**
 * Partidas decididas em sets (vôlei de praia, futevôlei, beach tennis). No placar, `a` e `b` passam a contar os sets
 * vencidos (é o que a chave, a tabela e os Resultados usam), `sets` guarda os pontos dos sets encerrados e `atual` os
 * do set em disputa. Categoria sem regras de sets continua com pontos corridos.
 */

export interface PontosSet {
  a: number;
  b: number;
}

export interface RegrasSets {
  /** Melhor de 1, 3 ou 5 sets. */
  melhorDe: number;
  /** Pontos (ou games) para fechar um set. */
  pontos: number;
  /** Pontos para fechar o último set possível (o tie-break). */
  pontosDecisivo: number;
  /** Diferença mínima para fechar o set. */
  vantagem: number;
  /** Fecha com um ponto de diferença ao chegar aqui (beach tennis: 7 x 6). Não vale no set decisivo. Null = sem teto. */
  teto: number | null;
}

/** Pontos de partida para cada modalidade; a organização ajusta conforme o regulamento. */
export const MODELOS_SETS: { id: string; rotulo: string; regras: RegrasSets }[] = [
  { id: 'volei', rotulo: 'Vôlei de praia', regras: { melhorDe: 3, pontos: 21, pontosDecisivo: 15, vantagem: 2, teto: null } },
  { id: 'futevolei', rotulo: 'Futevôlei', regras: { melhorDe: 3, pontos: 18, pontosDecisivo: 15, vantagem: 2, teto: null } },
  { id: 'beach', rotulo: 'Beach tennis', regras: { melhorDe: 3, pontos: 6, pontosDecisivo: 10, vantagem: 2, teto: 7 } },
];

export function textoDasRegras(r: RegrasSets | null | undefined): string {
  if (!r) return 'Pontos corridos';
  const sets = r.melhorDe === 1 ? `Set único de ${r.pontos}` : `Melhor de ${r.melhorDe} sets de ${r.pontos}`;
  const decisivo = r.melhorDe > 1 && r.pontosDecisivo !== r.pontos ? `, decisivo de ${r.pontosDecisivo}` : '';
  return `${sets}${decisivo}${r.vantagem > 1 ? `, com ${r.vantagem} de vantagem` : ''}`;
}

export function validarRegrasSets(r: RegrasSets): string[] {
  const inteiro = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;
  if (![1, 3, 5].includes(r.melhorDe)) return ['A partida é em 1, 3 ou 5 sets.'];
  if (!inteiro(r.pontos, 1, 99) || !inteiro(r.pontosDecisivo, 1, 99)) return ['Os pontos de um set vão de 1 a 99.'];
  if (!inteiro(r.vantagem, 1, 2)) return ['A vantagem é de 1 ou 2 pontos.'];
  if (r.teto !== null && !inteiro(r.teto, r.pontos, 99)) return ['O teto não pode ser menor que os pontos do set.'];
  return [];
}

export const setsParaVencer = (r: RegrasSets) => Math.floor(r.melhorDe / 2) + 1;

/** Quem venceu o set de número `indice` (0 = primeiro) com esses pontos; null enquanto ele não acabou. */
export function vencedorDoSet(r: RegrasSets, indice: number, set: PontosSet): 'a' | 'b' | null {
  const decisivo = indice === r.melhorDe - 1;
  const alvo = decisivo ? r.pontosDecisivo : r.pontos;
  const [maior, menor, lado] = set.a > set.b ? ([set.a, set.b, 'a'] as const) : ([set.b, set.a, 'b'] as const);
  if (!decisivo && r.teto !== null && maior === r.teto && menor === r.teto - 1) return lado;
  return maior >= alvo && maior - menor >= r.vantagem ? lado : null;
}

/** O set acabou exatamente aí: não há ponto depois do ponto que fechou. */
function fimDeSetValido(r: RegrasSets, indice: number, set: PontosSet): boolean {
  const lado = vencedorDoSet(r, indice, set);
  if (!lado) return false;
  const antes = { ...set, [lado]: set[lado] - 1 };
  return vencedorDoSet(r, indice, antes) !== lado;
}

export function contarSets(r: RegrasSets, sets: PontosSet[]): PontosSet {
  const total = { a: 0, b: 0 };
  sets.forEach((s, i) => {
    const v = vencedorDoSet(r, i, s);
    if (v) total[v]++;
  });
  return total;
}

/** Confere o placar de uma partida em sets. `finalizada` pede um vencedor; em andamento, o set atual pode estar aberto. */
export function validarSets(
  r: RegrasSets,
  placar: { a: number; b: number; sets?: PontosSet[]; atual?: PontosSet | null; finalizada?: boolean },
): string[] {
  const sets = placar.sets ?? [];
  const atual = placar.atual ?? null;
  const ponto = (n: number) => Number.isInteger(n) && n >= 0 && n <= 999;
  const precisa = setsParaVencer(r);
  if (sets.length > r.melhorDe) return [`A partida tem no máximo ${r.melhorDe} sets.`];
  const corridos = { a: 0, b: 0 };
  for (const [i, s] of sets.entries()) {
    if (corridos.a === precisa || corridos.b === precisa) return ['A partida já tinha vencedor: sobra set no placar.'];
    if (!ponto(s.a) || !ponto(s.b) || !fimDeSetValido(r, i, s)) return [`O ${i + 1}º set não fecha com ${s.a} x ${s.b} (${textoDasRegras(r)}).`];
    corridos[vencedorDoSet(r, i, s)!]++;
  }
  if (placar.a !== corridos.a || placar.b !== corridos.b) return ['Os sets vencidos não batem com os pontos de cada set.'];
  const decidida = corridos.a === precisa || corridos.b === precisa;
  if (placar.finalizada !== false) {
    return decidida && !atual ? [] : [`Para finalizar, um lado precisa vencer ${precisa} ${precisa === 1 ? 'set' : 'sets'}.`];
  }
  if (!atual) return [];
  if (decidida) return ['A partida já tem vencedor: finalize.'];
  if (!ponto(atual.a) || !ponto(atual.b)) return ['Pontos do set inválidos.'];
  if (vencedorDoSet(r, sets.length, atual) && !fimDeSetValido(r, sets.length, atual)) return ['O set já tinha acabado antes desses pontos.'];
  return [];
}

type PlacarEmSets = { a: number; b: number; sets?: PontosSet[]; atual?: PontosSet | null };

/** Placar em andamento a partir dos sets encerrados e do set em disputa. */
function montarParcial(r: RegrasSets, sets: PontosSet[], atual: PontosSet | null) {
  return { ...contarSets(r, sets), sets, atual, desempate: null, penaltis: null, finalizada: false };
}

/** Placar final a partir dos pontos de cada set (lançamento direto e correção). */
export function placarDeSets(r: RegrasSets, sets: PontosSet[]) {
  return { ...montarParcial(r, sets, null), finalizada: true };
}

export const partidaDecidida = (r: RegrasSets, p: { a: number; b: number }) => Math.max(p.a, p.b) >= setsParaVencer(r);

/**
 * Um toque de +1 ou −1 numa partida em sets. O ponto que fecha o set guarda o set e abre o próximo; o −1 logo depois
 * disso reabre o set fechado. Devolve null quando não há o que mudar.
 */
export function pontuarSets(r: RegrasSets, p: PlacarEmSets, lado: 'a' | 'b', delta: 1 | -1) {
  const sets = p.sets ?? [];
  const atual = p.atual ?? { a: 0, b: 0 };
  if (delta === 1) {
    if (partidaDecidida(r, p)) return null;
    const novo = { ...atual, [lado]: atual[lado] + 1 };
    if (!vencedorDoSet(r, sets.length, novo)) return montarParcial(r, sets, novo);
    const fechados = [...sets, novo];
    return montarParcial(r, fechados, partidaDecidida(r, contarSets(r, fechados)) ? null : { a: 0, b: 0 });
  }
  if (atual[lado] > 0) return montarParcial(r, sets, { ...atual, [lado]: atual[lado] - 1 });
  const ultimo = sets[sets.length - 1];
  if (!ultimo || atual.a || atual.b || vencedorDoSet(r, sets.length - 1, ultimo) !== lado) return null;
  return montarParcial(r, sets.slice(0, -1), { ...ultimo, [lado]: ultimo[lado] - 1 });
}

/** Os números grandes da tela: os pontos do set em disputa; fora disso, o placar (pontos ou sets vencidos). */
export function numerosDoPlacar(p: { a: number; b: number; atual?: PontosSet | null; finalizada?: boolean }): PontosSet {
  return p.finalizada === false && p.atual ? p.atual : { a: p.a, b: p.b };
}

/** "Sets 1 × 0 (21-18)" durante a partida; "21-18, 19-21, 15-12" no fim. Vazio sem sets. */
export function resumoDosSets(p: { a: number; b: number; sets?: PontosSet[]; atual?: PontosSet | null; finalizada?: boolean }): string {
  if (!p.sets && !p.atual) return '';
  const lista = (p.sets ?? []).map((s) => `${s.a}-${s.b}`).join(', ');
  if (p.finalizada !== false) return lista;
  return `Sets ${p.a} × ${p.b}${lista ? ` (${lista})` : ''}`;
}
