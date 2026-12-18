/**
 * Provas sem confronto direto: por tempo (canoagem, SUP) e baterias com notas por onda (surf, bodyboard, skimboard).
 * Quem fez check-in é sorteado em baterias; o resultado de cada uma decide quem passa para a fase seguinte, até a
 * final. Tudo (classificação da bateria, próxima fase, classificação da categoria) é calculado aqui, no front e no back.
 */

export const TIPOS_PROVA = ['tempo', 'notas'] as const;
export type TipoProva = (typeof TIPOS_PROVA)[number];
export const ROTULO_TIPO_PROVA: Record<TipoProva, string> = { tempo: 'Prova por tempo', notas: 'Baterias com notas' };

export interface RegrasProva {
  tipo: TipoProva;
  /** Atletas por bateria. */
  porBateria: number;
  /** Quantos de cada bateria passam de fase. 0 = uma fase só (todos comparados juntos). */
  avancam: number;
  /** Notas: quantas das melhores ondas somam. */
  ondas: number;
  /** Tempo: casas depois do segundo. */
  casas: number;
}

export const MODELOS_PROVA: Record<TipoProva, RegrasProva> = {
  tempo: { tipo: 'tempo', porBateria: 8, avancam: 0, ondas: 2, casas: 2 },
  notas: { tipo: 'notas', porBateria: 4, avancam: 2, ondas: 2, casas: 2 },
};

export const NOTA_MAXIMA = 10;
export const MAX_ONDAS_NA_BATERIA = 20;

export const FORA_DA_PROVA = ['nao_largou', 'nao_terminou', 'desclassificado'] as const;
export type ForaDaProva = (typeof FORA_DA_PROVA)[number];
export const ROTULO_FORA: Record<ForaDaProva, string> = {
  nao_largou: 'Não largou',
  nao_terminou: 'Não terminou',
  desclassificado: 'Desclassificado',
};

export interface Marca {
  /** Milésimos de segundo. */
  tempo?: number | null;
  ondas?: number[];
  fora?: ForaDaProva | null;
}

export type EstadoBateria = 'programada' | 'em_andamento' | 'finalizada';
export const ROTULO_ESTADO_BATERIA: Record<EstadoBateria, string> = { programada: 'Programada', em_andamento: 'Em andamento', finalizada: 'Finalizada' };

export interface Bateria {
  /** "f0-b1": fase e bateria, começando em zero. */
  id: string;
  participantes: string[];
  marcas: Record<string, Marca>;
  estado: EstadoBateria;
  /** Contra sobrescrita entre duas pessoas. */
  versao: number;
  atualizadoPor?: string | null;
}

export interface Prova {
  regras: RegrasProva;
  fases: Bateria[][];
}

export interface LinhaBateria {
  participanteId: string;
  nome: string;
  /** Null enquanto não há marca. */
  posicao: number | null;
  /** "1:23,45", "14,50" ou o motivo de estar fora. Vazio sem marca. */
  marca: string;
  /** Passa de fase (só com a bateria finalizada). */
  avanca: boolean;
}

export function textoDaProva(r: RegrasProva): string {
  const base = `${ROTULO_TIPO_PROVA[r.tipo]}, ${r.porBateria} por bateria`;
  const passa = r.avancam ? `, passam ${r.avancam}` : r.tipo === 'tempo' ? ', final direta pelo tempo' : '';
  return r.tipo === 'notas' ? `${base}${passa}, soma das ${r.ondas} melhores ondas` : `${base}${passa}`;
}

export function validarRegrasProva(r: RegrasProva): string[] {
  const inteiro = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;
  if (!TIPOS_PROVA.includes(r.tipo)) return ['Escolha o tipo de prova.'];
  if (!inteiro(r.porBateria, 2, 40)) return ['A bateria tem de 2 a 40 atletas.'];
  if (!inteiro(r.avancam, 0, Math.floor(r.porBateria / 2))) {
    return [`Passam no máximo ${Math.floor(r.porBateria / 2)} de cada bateria (metade), para as fases chegarem à final.`];
  }
  if (r.tipo === 'notas' && r.avancam === 0) return ['Em baterias com notas, diga quantos passam de cada bateria.'];
  if (!inteiro(r.ondas, 1, 10)) return ['A nota soma de 1 a 10 ondas.'];
  if (!inteiro(r.casas, 0, 3)) return ['O tempo tem de 0 a 3 casas.'];
  return [];
}

export const idBateria = (fase: number, bateria: number) => `f${fase}-b${bateria}`;
export const BATERIA_ID = /^f\d{1,2}-b\d{1,3}$/;

/** Distribui em serpentina (1, 2, 3, 3, 2, 1...), para as baterias ficarem equilibradas. */
function distribuir(ids: string[], porBateria: number, fase: number): Bateria[] {
  const qtd = Math.max(1, Math.ceil(ids.length / porBateria));
  const baterias: Bateria[] = Array.from({ length: qtd }, (_, i) => ({ id: idBateria(fase, i), participantes: [], marcas: {}, estado: 'programada', versao: 0 }));
  ids.forEach((id, i) => {
    const volta = Math.floor(i / qtd);
    const pos = i % qtd;
    baterias[volta % 2 === 0 ? pos : qtd - 1 - pos].participantes.push(id);
  });
  return baterias;
}

export function montarProva(ids: string[], regras: RegrasProva, aleatorio: () => number = Math.random): Prova {
  const erros = validarRegrasProva(regras);
  if (ids.length < 2) erros.push('A prova precisa de pelo menos 2 participantes.');
  if (erros.length) throw new Error(erros.join(' '));
  const sorteados = [...ids];
  for (let i = sorteados.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [sorteados[i], sorteados[j]] = [sorteados[j], sorteados[i]];
  }
  return { regras, fases: [distribuir(sorteados, regras.porBateria, 0)] };
}

export const participantesDaProva = (p: Prova): string[] => p.fases[0]?.flatMap((b) => b.participantes) ?? [];
export const temMarca = (p: Prova): boolean => p.fases.some((f) => f.some((b) => b.estado !== 'programada' || Object.keys(b.marcas).length > 0));

export function formatarTempo(ms: number, casas: number): string {
  const unidade = 10 ** (3 - casas);
  const total = Math.round(ms / unidade) * unidade;
  const minutos = Math.floor(total / 60_000);
  const segundos = (total % 60_000) / 1000;
  const s = segundos.toFixed(casas).replace('.', ',');
  return minutos ? `${minutos}:${segundos < 10 ? '0' : ''}${s}` : s;
}

/** Aceita "83,45", "1:23.45" e "1:02:03". Null quando não é um tempo. */
export function lerTempo(texto: string): number | null {
  const partes = texto.trim().replace(',', '.').split(':');
  if (partes.length > 3 || !partes.every((x, i) => (i === partes.length - 1 ? /^\d{1,5}(\.\d{1,3})?$/ : /^\d{1,3}$/).test(x))) return null;
  const ms = Math.round(partes.reduce((soma, x) => soma * 60 + Number(x), 0) * 1000);
  return ms > 0 && ms < 24 * 3_600_000 ? ms : null;
}

const centesimos = (n: number) => Math.round(n * 100);
const melhores = (marca: Marca) => [...(marca.ondas ?? [])].sort((a, b) => b - a);
export const somaDasOndas = (marca: Marca, quantas: number) => melhores(marca).slice(0, quantas).reduce((s, n) => s + centesimos(n), 0) / 100;

/** Chave de ordenação: menor é melhor. Null = sem marca. Nas notas, o empate vai para a melhor onda, depois a segunda... */
function chaveDe(r: RegrasProva, m: Marca | undefined): number[] | null {
  if (!m) return null;
  if (m.fora) return [1];
  if (r.tipo === 'tempo') return m.tempo ? [0, Math.round(m.tempo / 10 ** (3 - r.casas))] : null;
  if (!m.ondas?.length) return null;
  return [0, -centesimos(somaDasOndas(m, r.ondas)), ...melhores(m).map((n) => -centesimos(n))];
}

function comparar(x: number[] | null, y: number[] | null): number {
  if (!x || !y) return x ? -1 : y ? 1 : 0;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

export function textoDaMarca(r: RegrasProva, m: Marca | undefined): string {
  if (!m) return '';
  if (m.fora) return ROTULO_FORA[m.fora];
  if (r.tipo === 'tempo') return m.tempo ? formatarTempo(m.tempo, r.casas) : '';
  return m.ondas?.length ? somaDasOndas(m, r.ondas).toFixed(2).replace('.', ',') : '';
}

/** Ordena por marca e numera (empatados dividem a posição; fora da prova e sem marca não têm posição). */
function classificar(r: RegrasProva, entradas: { id: string; marca: Marca | undefined }[]) {
  const ordenadas = entradas.map((e) => ({ ...e, chave: chaveDe(r, e.marca) })).sort((x, y) => comparar(x.chave, y.chave));
  let posicao = 0;
  return ordenadas.map((e, i) => {
    const vale = !!e.chave && !e.marca?.fora;
    if (vale && (i === 0 || comparar(ordenadas[i - 1].chave, e.chave) !== 0)) posicao = i + 1;
    return { ...e, posicao: vale ? posicao : null };
  });
}

/** A fase `f` é a última: uma bateria só, ou prova sem avanço. */
export const ehFinal = (p: Prova, f: number) => p.regras.avancam === 0 || (p.fases[f]?.length ?? 0) <= 1;

export function nomeDaFaseProva(p: Prova, f: number): string {
  if (p.regras.avancam === 0) return 'Final';
  if ((p.fases[f]?.length ?? 0) <= 1) return 'Final';
  return `${f + 1}ª fase`;
}

export function tabelaDaBateria(p: Prova, b: Bateria, nomes: Record<string, string>): LinhaBateria[] {
  const fase = Number(b.id.slice(1).split('-')[0]);
  const final = ehFinal(p, fase);
  return classificar(p.regras, b.participantes.map((id) => ({ id, marca: b.marcas[id] }))).map((e) => ({
    participanteId: e.id,
    nome: nomes[e.id] ?? 'Participante removido',
    posicao: e.posicao,
    marca: textoDaMarca(p.regras, e.marca),
    avanca: !final && b.estado === 'finalizada' && e.posicao !== null && e.posicao <= p.regras.avancam,
  }));
}

/** Confere as marcas de uma bateria. Para finalizar, todos precisam de marca ou de um motivo para estar fora. */
export function validarMarcas(p: Prova, b: Bateria, marcas: Record<string, Marca>, finalizar: boolean, nomes: Record<string, string>): string[] {
  const nome = (id: string) => nomes[id] ?? 'Participante';
  for (const [id, m] of Object.entries(marcas)) {
    if (!b.participantes.includes(id)) return ['Há um atleta que não é desta bateria.'];
    if (m.tempo != null && !(Number.isInteger(m.tempo) && m.tempo > 0 && m.tempo < 24 * 3_600_000)) return [`Tempo inválido para ${nome(id)}.`];
    if (m.ondas && (m.ondas.length > MAX_ONDAS_NA_BATERIA || m.ondas.some((n) => !(n >= 0 && n <= NOTA_MAXIMA) || Math.abs(centesimos(n) - n * 100) > 1e-6))) {
      return [`As notas de ${nome(id)} vão de 0 a ${NOTA_MAXIMA}, com até 2 casas.`];
    }
    if (m.fora && !FORA_DA_PROVA.includes(m.fora)) return ['Situação inválida.'];
  }
  if (finalizar) {
    const faltam = b.participantes.filter((id) => chaveDe(p.regras, marcas[id]) === null);
    if (faltam.length) return [`Falta o resultado de ${faltam.map(nome).join(', ')}.`];
  }
  return [];
}

/**
 * Grava as marcas de uma bateria e devolve a prova nova. Com todas as baterias da fase finalizadas, a próxima fase é
 * montada com os classificados (os primeiros de cada bateria, depois os segundos...). Mexer numa fase apaga as
 * seguintes, que só podem não ter começado.
 */
export function salvarBateria(p: Prova, id: string, marcas: Record<string, Marca>, finalizar: boolean): Prova {
  const f = p.fases.findIndex((fase) => fase.some((b) => b.id === id));
  if (f < 0) throw new Error('Bateria não encontrada.');
  if (temMarca({ ...p, fases: p.fases.slice(f + 1) })) throw new Error('A fase seguinte já começou: não dá mais para mudar esta bateria.');
  const fase = p.fases[f].map((b): Bateria => (b.id === id ? { ...b, marcas, estado: finalizar ? 'finalizada' : 'em_andamento', versao: b.versao + 1 } : b));
  const fases = [...p.fases.slice(0, f), fase];
  const nova = { ...p, fases };
  if (ehFinal(nova, f) || !fase.every((b) => b.estado === 'finalizada')) return nova;
  const classificados = Array.from({ length: p.regras.avancam }, (_, pos) =>
    fase.flatMap((b) => tabelaDaBateria(nova, b, {}).filter((_, i) => i === pos).filter((l) => l.avanca).map((l) => l.participanteId)),
  ).flat();
  // Todos fora (ninguém largou): não há o que continuar.
  return classificados.length < 2 ? nova : { ...p, fases: [...fases, distribuir(classificados, p.regras.porBateria, f + 1)] };
}

export const provaEncerrada = (p: Prova): boolean => {
  const f = p.fases.length - 1;
  return f >= 0 && ehFinal(p, f) && p.fases[f].every((b) => b.estado === 'finalizada');
};

/**
 * Classificação da categoria, só com a prova encerrada: primeiro a final (pela marca), depois quem caiu em cada fase,
 * da mais adiantada para trás (pela posição na bateria e pela marca). Quem está fora da prova não é classificado.
 */
export function classificacaoDaProva(p: Prova, nomes: Record<string, string>): { posicao: number; participanteId: string; nome: string }[] | null {
  if (!provaEncerrada(p)) return null;
  const vistos = new Set<string>();
  const saida: { participanteId: string; nome: string }[] = [];
  for (let f = p.fases.length - 1; f >= 0; f--) {
    const final = f === p.fases.length - 1;
    const linhas = p.fases[f].flatMap((b) =>
      classificar(p.regras, b.participantes.map((id) => ({ id, marca: b.marcas[id] }))).filter((e) => e.posicao !== null && !vistos.has(e.id)),
    );
    linhas.sort((x, y) => (final ? 0 : x.posicao! - y.posicao!) || comparar(x.chave, y.chave));
    for (const l of linhas) saida.push({ participanteId: l.id, nome: nomes[l.id] ?? 'Participante removido' });
    for (const b of p.fases[f]) for (const id of b.participantes) vistos.add(id);
  }
  return saida.map((x, i) => ({ posicao: i + 1, ...x }));
}

export function campeaoDaProva(p: Prova, nomes: Record<string, string>): string | null {
  return classificacaoDaProva(p, nomes)?.[0]?.nome ?? null;
}

/** A bateria que interessa agora: a em andamento; senão a próxima a começar; senão a última. */
export function bateriaDaVez(p: Prova): { bateria: Bateria; fase: number; numero: number } | null {
  const todas = p.fases.flatMap((f, fase) => f.map((bateria, i) => ({ bateria, fase, numero: i + 1 })));
  return todas.find((x) => x.bateria.estado === 'em_andamento') ?? todas.find((x) => x.bateria.estado === 'programada') ?? todas[todas.length - 1] ?? null;
}

export function rotuloDaBateria(p: Prova, fase: number, numero: number): string {
  const nome = nomeDaFaseProva(p, fase);
  return (p.fases[fase]?.length ?? 0) <= 1 ? nome : `${nome} · Bateria ${numero}`;
}

/** Troca um participante por outro (desistência antes de competir). */
export function substituirNaProva(p: Prova, sai: string, entra: string): Prova {
  return { ...p, fases: p.fases.map((f) => f.map((b) => ({ ...b, participantes: b.participantes.map((id) => (id === sai ? entra : id)) }))) };
}
