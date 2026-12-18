import type { Agenda } from './chave-participante';
import type { Prova } from './prova';
import { validarSets, type PontosSet, type RegrasSets } from './sets';
import type { RegistrosPartidas } from './placar';
import type { FaseMataMata, Grupo, Jogo } from './conteudo';

/**
 * Chaveamento de uma categoria: sorteio entre quem fez check-in, em três formatos (mata-mata, grupos + mata-mata e
 * todos contra todos). O banco guarda só o resultado do sorteio (a `EstruturaChave`) e os placares; quem joga cada
 * partida, quem avançou e a tabela são calculados aqui, pelas mesmas funções no front e no back.
 */

export const FORMATOS_CHAVEAMENTO = ['MATA_MATA', 'GRUPOS_MATA_MATA', 'TODOS_CONTRA_TODOS'] as const;
export type FormatoChaveamento = (typeof FORMATOS_CHAVEAMENTO)[number];

export const ROTULO_FORMATO_CHAVEAMENTO: Record<FormatoChaveamento, string> = {
  MATA_MATA: 'Mata-mata',
  GRUPOS_MATA_MATA: 'Fase de grupos + mata-mata',
  TODOS_CONTRA_TODOS: 'Todos contra todos',
};

/**
 * NO_SORTEIO: entra no próximo sorteio (ou já está na chave). ESPERA: chegou depois do sorteio, ou foi tirado dele.
 * DESISTENTE: saiu da chave e foi substituído.
 */
export type SituacaoParticipanteChave = 'NO_SORTEIO' | 'ESPERA' | 'DESISTENTE';

export const MAX_PARTICIPANTES_CHAVE = 128;

/** Vaga da primeira fase do mata-mata. */
export type VagaChave =
  | { tipo: 'participante'; id: string }
  | { tipo: 'folga' }
  /** `posicao` começa em 1 (1º colocado do grupo). */
  | { tipo: 'grupo'; grupo: number; posicao: number };

export interface GrupoSorteado {
  nome: string;
  /** Ids dos participantes, na ordem do sorteio (define a tabela de rodadas). */
  participantes: string[];
  /** Quantos passam para o mata-mata (0 em todos contra todos). */
  classificados: number;
}

/** O que o sorteio decidiu. Tudo o mais (partidas, quem avança, tabela) sai daqui e dos placares. */
export interface EstruturaChave {
  formato: FormatoChaveamento;
  grupos: GrupoSorteado[];
  /** Vagas da primeira fase do mata-mata (sempre uma potência de 2); null sem mata-mata. */
  mataMata: VagaChave[] | null;
  /** Partidas em sets; null ou ausente = pontos corridos. */
  regras?: RegrasSets | null;
}

export interface Placar {
  a: number;
  b: number;
  /** Empate no mata-mata: lado que venceu no desempate (pênaltis, tie-break...). Null fora disso. */
  desempate: 'a' | 'b' | null;
  /** Placar do desempate (pênaltis, tie-break), quando houve. Vai para os resultados como pênaltis. */
  penaltis?: { a: number; b: number } | null;
  /** False = partida em andamento (placar parcial). True ou ausente = partida encerrada. */
  finalizada?: boolean;
  /** Só em categorias com sets: os sets encerrados (`a` e `b` contam os vencidos) e o set em disputa. */
  sets?: PontosSet[];
  atual?: PontosSet | null;
}

const placarFinalizado = (placar: Placar | null | undefined): boolean => Boolean(placar && placar.finalizada !== false);

/** Placar de cada partida, pelo id da partida. */
export type Placares = Record<string, Placar>;

export interface ConfigSorteio {
  formato: FormatoChaveamento;
  /** Só em grupos + mata-mata. */
  grupos?: number | null;
  /** Classificados por grupo, só em grupos + mata-mata. */
  classificados?: number | null;
}

export interface ParticipanteSorteio {
  id: string;
  cabecaDeChave: boolean;
}

// ---------- o que a tela mostra ----------

export interface LadoPartida {
  /** Null enquanto não se sabe quem joga (ou na folga). */
  participanteId: string | null;
  /** Nome, ou o que vai definir o lado ("1º do Grupo A", "Vencedor de Quartas 2", "Folga"). */
  nome: string;
}

export type SituacaoPartida = 'aguardando' | 'pronta' | 'em_andamento' | 'encerrada' | 'folga';

export interface PartidaChave {
  id: string;
  /** "Grupo A · Rodada 1", "Semifinal 2"... */
  rotulo: string;
  a: LadoPartida;
  b: LadoPartida;
  placar: Placar | null;
  /** Mata-mata: lado que avançou (também na folga). Grupos: só quando alguém venceu. */
  vencedor: 'a' | 'b' | null;
  situacao: SituacaoPartida;
  /** Partida do mata-mata (empate pede desempate). */
  eliminatoria: boolean;
}

export interface LinhaTabela {
  participanteId: string;
  nome: string;
  jogos: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  pro: number;
  contra: number;
  saldo: number;
  pontos: number;
}

export interface GrupoMontado {
  nome: string;
  classificados: number;
  tabela: LinhaTabela[];
  rodadas: { numero: number; partidas: PartidaChave[] }[];
  /** Todos os jogos do grupo têm placar. */
  completo: boolean;
}

export interface FaseMontada {
  nome: string;
  partidas: PartidaChave[];
}

export interface ChaveMontada {
  grupos: GrupoMontado[];
  mataMata: FaseMontada[];
  campeao: { participanteId: string; nome: string } | null;
  /** Partidas com os dois lados definidos e sem placar, na ordem em que aparecem. */
  proximas: PartidaChave[];
  /** Algum placar foi lançado: a chave está travada. */
  temPlacar: boolean;
}

// ---------- sorteio ----------

export function proximaPotenciaDe2(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/**
 * Ordem das vagas numa chave de `tamanho` (potência de 2): o número em cada posição é o ranking que ocupa a vaga.
 * Os melhores rankings ficam o mais longe possível uns dos outros (1 e 2 só se encontram na final). Ex.: 8 → 1,8,4,5,2,7,3,6.
 */
export function ordemDaChave(tamanho: number): number[] {
  let ordem = [1];
  while (ordem.length < tamanho) {
    const soma = ordem.length * 2 + 1;
    ordem = ordem.flatMap((r) => [r, soma - r]);
  }
  return ordem;
}

function embaralhar<T>(itens: T[], aleatorio: () => number): T[] {
  const copia = [...itens];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function nomeDoGrupo(indice: number): string {
  return `Grupo ${LETRAS[indice] ?? indice + 1}`;
}

/** Confere a configuração antes do sorteio. Devolve as mensagens de erro (vazio = pode sortear). */
export function validarConfigSorteio(quantidade: number, config: ConfigSorteio): string[] {
  const erros: string[] = [];
  if (!FORMATOS_CHAVEAMENTO.includes(config.formato)) return ['Escolha o formato do campeonato.'];
  if (quantidade < 2) erros.push('O sorteio precisa de pelo menos 2 participantes.');
  if (quantidade > MAX_PARTICIPANTES_CHAVE) erros.push(`O sorteio aceita até ${MAX_PARTICIPANTES_CHAVE} participantes.`);
  if (config.formato === 'TODOS_CONTRA_TODOS' && quantidade > 32) {
    erros.push('Todos contra todos aceita até 32 participantes. Para mais gente, use grupos + mata-mata.');
  }
  if (config.formato === 'GRUPOS_MATA_MATA') {
    const g = config.grupos ?? 0;
    const q = config.classificados ?? 0;
    if (!Number.isInteger(g) || g < 2) erros.push('Informe pelo menos 2 grupos.');
    else if (g > LETRAS.length) erros.push(`O sorteio aceita até ${LETRAS.length} grupos.`);
    else if (quantidade >= 2 && quantidade < g * 2) erros.push(`Com ${g} grupos, são precisos pelo menos ${g * 2} participantes (2 por grupo).`);
    else {
      const menor = Math.floor(quantidade / g);
      if (!Number.isInteger(q) || q < 1) erros.push('Informe quantos passam de cada grupo (pelo menos 1).');
      else if (q >= menor) erros.push(`Com ${quantidade} participantes em ${g} grupos, passam no máximo ${menor - 1} por grupo.`);
    }
  }
  return erros;
}

/**
 * Faz o sorteio. Os cabeças de chave ficam espalhados: no mata-mata, em vagas que só se cruzam nas fases finais (e
 * recebem as folgas primeiro); nos grupos, um por grupo enquanto houver grupo. Sem cabeças, tudo é aleatório.
 */
export function sortear(
  participantes: ParticipanteSorteio[],
  config: ConfigSorteio,
  aleatorio: () => number = Math.random,
): EstruturaChave {
  const erros = validarConfigSorteio(participantes.length, config);
  if (erros.length) throw new Error(erros.join(' '));

  const cabecas = embaralhar(participantes.filter((p) => p.cabecaDeChave), aleatorio).map((p) => p.id);
  const demais = embaralhar(participantes.filter((p) => !p.cabecaDeChave), aleatorio).map((p) => p.id);
  const ranking = [...cabecas, ...demais];

  if (config.formato === 'TODOS_CONTRA_TODOS') {
    return { formato: config.formato, grupos: [{ nome: 'Todos contra todos', participantes: ranking, classificados: 0 }], mataMata: null };
  }

  if (config.formato === 'MATA_MATA') {
    const tamanho = proximaPotenciaDe2(ranking.length);
    const mataMata: VagaChave[] = ordemDaChave(tamanho).map((r) => (r <= ranking.length ? { tipo: 'participante', id: ranking[r - 1] } : { tipo: 'folga' }));
    return { formato: config.formato, grupos: [], mataMata };
  }

  // Grupos + mata-mata: distribuição em serpentina (A, B, C, C, B, A...), cabeças primeiro.
  const qtdGrupos = config.grupos!;
  const classificados = config.classificados!;
  const grupos: GrupoSorteado[] = Array.from({ length: qtdGrupos }, (_, i) => ({ nome: nomeDoGrupo(i), participantes: [], classificados }));
  ranking.forEach((id, i) => {
    const volta = Math.floor(i / qtdGrupos);
    const pos = i % qtdGrupos;
    grupos[volta % 2 === 0 ? pos : qtdGrupos - 1 - pos].participantes.push(id);
  });
  // Ranking das vagas: todos os 1ºs (A, B, C...), depois os 2ºs... Assim o 1º de um grupo pega o 2º de outro.
  const vagas: VagaChave[] = [];
  for (let posicao = 1; posicao <= classificados; posicao++) {
    for (let grupo = 0; grupo < qtdGrupos; grupo++) vagas.push({ tipo: 'grupo', grupo, posicao });
  }
  const tamanho = proximaPotenciaDe2(vagas.length);
  const mataMata = ordemDaChave(tamanho).map((r) => (r <= vagas.length ? vagas[r - 1] : ({ tipo: 'folga' } as VagaChave)));
  return { formato: config.formato, grupos, mataMata };
}

/** Ids de quem está na chave. */
export function participantesDaEstrutura(estrutura: EstruturaChave): string[] {
  const ids = estrutura.grupos.flatMap((g) => g.participantes);
  for (const v of estrutura.mataMata ?? []) if (v.tipo === 'participante') ids.push(v.id);
  return ids;
}

/** Troca um participante por outro em todos os lugares da chave. */
export function substituirNaEstrutura(estrutura: EstruturaChave, saiId: string, entraId: string): EstruturaChave {
  return {
    ...estrutura,
    grupos: estrutura.grupos.map((g) => ({ ...g, participantes: g.participantes.map((p) => (p === saiId ? entraId : p)) })),
    mataMata: estrutura.mataMata?.map((v) => (v.tipo === 'participante' && v.id === saiId ? { tipo: 'participante', id: entraId } : v)) ?? null,
  };
}

// ---------- montar a chave a partir do sorteio e dos placares ----------

/** Rodadas de todos contra todos pelo método do círculo (com número ímpar, cada rodada um folga). */
export function rodadasTodosContraTodos(ids: string[]): [string, string][][] {
  const lista: (string | null)[] = [...ids];
  if (lista.length % 2 === 1) lista.push(null);
  const n = lista.length;
  const rodadas: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const jogos: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const x = lista[i];
      const y = lista[n - 1 - i];
      if (x && y) jogos.push(r % 2 === 0 ? [x, y] : [y, x]);
    }
    rodadas.push(jogos);
    // gira todos menos o primeiro
    lista.splice(1, 0, lista.pop()!);
  }
  return rodadas;
}

export function nomeDaFase(partidas: number): string {
  if (partidas === 1) return 'Final';
  if (partidas === 2) return 'Semifinal';
  if (partidas === 4) return 'Quartas de final';
  if (partidas === 8) return 'Oitavas de final';
  return `Fase de ${partidas * 2}`;
}

function idPartidaGrupo(g: number, r: number, p: number) {
  return `g${g}-r${r}-p${p}`;
}
function idPartidaMataMata(fase: number, i: number) {
  return `m${fase}-${i}`;
}

function vencedorDoPlacar(placar: Placar): 'a' | 'b' | null {
  if (placar.a > placar.b) return 'a';
  if (placar.b > placar.a) return 'b';
  return placar.desempate;
}

function ordenarTabela(linhas: LinhaTabela[], ordemSorteio: string[]): LinhaTabela[] {
  return [...linhas].sort(
    (x, y) =>
      y.pontos - x.pontos ||
      y.vitorias - x.vitorias ||
      y.saldo - x.saldo ||
      y.pro - x.pro ||
      ordemSorteio.indexOf(x.participanteId) - ordemSorteio.indexOf(y.participanteId),
  );
}

/**
 * Monta a chave: partidas de cada grupo com a tabela (vitória 3, empate 1), fases do mata-mata com quem já avançou,
 * campeão e próximas partidas. `nomes` traz o nome de cada participante pelo id.
 */
export function montarChave(estrutura: EstruturaChave, placares: Placares, nomes: Record<string, string>): ChaveMontada {
  const nome = (id: string) => nomes[id] ?? 'Participante removido';
  const lado = (id: string): LadoPartida => ({ participanteId: id, nome: nome(id) });

  const grupos: GrupoMontado[] = estrutura.grupos.map((g, gi) => {
    const linhas = new Map<string, LinhaTabela>(
      g.participantes.map((id) => [id, { participanteId: id, nome: nome(id), jogos: 0, vitorias: 0, empates: 0, derrotas: 0, pro: 0, contra: 0, saldo: 0, pontos: 0 }]),
    );
    let completo = true;
    const rodadas = rodadasTodosContraTodos(g.participantes).map((jogos, ri) => ({
      numero: ri + 1,
      partidas: jogos.map(([x, y], pi): PartidaChave => {
        const id = idPartidaGrupo(gi, ri, pi);
        const placar = placares[id] ?? null;
        const finalizada = placarFinalizado(placar);
        let vencedor: 'a' | 'b' | null = null;
        if (finalizada && placar) {
          const lx = linhas.get(x)!;
          const ly = linhas.get(y)!;
          lx.jogos++;
          ly.jogos++;
          lx.pro += placar.a;
          lx.contra += placar.b;
          ly.pro += placar.b;
          ly.contra += placar.a;
          if (placar.a > placar.b) {
            vencedor = 'a';
            lx.vitorias++;
            ly.derrotas++;
          } else if (placar.b > placar.a) {
            vencedor = 'b';
            ly.vitorias++;
            lx.derrotas++;
          } else {
            lx.empates++;
            ly.empates++;
          }
        } else completo = false;
        return {
          id,
          rotulo: `${g.nome} · Rodada ${ri + 1}`,
          a: lado(x),
          b: lado(y),
          placar,
          vencedor,
          situacao: finalizada ? 'encerrada' : placar ? 'em_andamento' : 'pronta',
          eliminatoria: false,
        };
      }),
    }));
    for (const l of linhas.values()) {
      l.saldo = l.pro - l.contra;
      l.pontos = l.vitorias * 3 + l.empates;
    }
    return { nome: g.nome, classificados: g.classificados, tabela: ordenarTabela([...linhas.values()], g.participantes), rodadas, completo };
  });

  // Mata-mata: cada fase sai da anterior; um lado com folga avança sozinho.
  const mataMata: FaseMontada[] = [];
  if (estrutura.mataMata && estrutura.mataMata.length >= 2) {
    let lados: LadoPartida[] = estrutura.mataMata.map((v): LadoPartida => {
      if (v.tipo === 'participante') return lado(v.id);
      if (v.tipo === 'folga') return { participanteId: null, nome: 'Folga' };
      const grupo = grupos[v.grupo];
      const rotulo = `${v.posicao}º do ${grupo?.nome ?? `grupo ${v.grupo + 1}`}`;
      if (grupo?.completo) {
        const linha = grupo.tabela[v.posicao - 1];
        if (linha) return lado(linha.participanteId);
      }
      return { participanteId: null, nome: rotulo };
    });
    let folgas = estrutura.mataMata.map((v) => v.tipo === 'folga');
    let fase = 0;
    while (lados.length >= 2) {
      const qtd = lados.length / 2;
      const nomeFase = nomeDaFase(qtd);
      const partidas: PartidaChave[] = [];
      const proximos: LadoPartida[] = [];
      const proximasFolgas: boolean[] = [];
      for (let i = 0; i < qtd; i++) {
        const a = lados[2 * i];
        const b = lados[2 * i + 1];
        const folgaA = folgas[2 * i];
        const folgaB = folgas[2 * i + 1];
        const id = idPartidaMataMata(fase, i);
        const rotulo = qtd === 1 ? nomeFase : `${nomeFase} ${i + 1}`;
        let placar: Placar | null = null;
        let vencedor: 'a' | 'b' | null = null;
        let situacao: SituacaoPartida;
        if (folgaA || folgaB) {
          situacao = 'folga';
          vencedor = folgaA && folgaB ? null : folgaA ? 'b' : 'a';
        } else if (a.participanteId && b.participanteId) {
          placar = placares[id] ?? null;
          const finalizada = placarFinalizado(placar);
          vencedor = finalizada && placar ? vencedorDoPlacar(placar) : null;
          situacao = finalizada ? 'encerrada' : placar ? 'em_andamento' : 'pronta';
        } else situacao = 'aguardando';
        partidas.push({ id, rotulo, a, b, placar, vencedor, situacao, eliminatoria: true });
        proximasFolgas.push(folgaA && folgaB);
        proximos.push(vencedor ? (vencedor === 'a' ? a : b) : { participanteId: null, nome: `Vencedor de ${rotulo}` });
      }
      mataMata.push({ nome: nomeFase, partidas });
      lados = proximos;
      folgas = proximasFolgas;
      fase++;
    }
  }

  let campeao: ChaveMontada['campeao'] = null;
  if (mataMata.length) {
    const final = mataMata[mataMata.length - 1].partidas[0];
    const quem = final.vencedor ? final[final.vencedor] : null;
    if (quem?.participanteId) campeao = { participanteId: quem.participanteId, nome: quem.nome };
  } else if (estrutura.formato === 'TODOS_CONTRA_TODOS' && grupos[0]?.completo && grupos[0].tabela[0]) {
    campeao = { participanteId: grupos[0].tabela[0].participanteId, nome: grupos[0].tabela[0].nome };
  }

  // Próximas: rodada por rodada, alternando os grupos (a 1ª rodada de todos os grupos antes da 2ª).
  const rodadasDosGrupos = grupos
    .flatMap((g) => g.rodadas)
    .map((r, i) => ({ r, i }))
    .sort((x, y) => x.r.numero - y.r.numero || x.i - y.i)
    .flatMap(({ r }) => r.partidas);
  const todas = [...rodadasDosGrupos, ...mataMata.flatMap((f) => f.partidas)];
  return {
    grupos,
    mataMata,
    campeao,
    proximas: todas.filter((p) => p.situacao === 'pronta'),
    temPlacar: Object.keys(placares).length > 0,
  };
}

/** Todas as partidas da chave montada, na ordem da tela. */
export function partidasDaChave(chave: ChaveMontada): PartidaChave[] {
  return [...chave.grupos.flatMap((g) => g.rodadas.flatMap((r) => r.partidas)), ...chave.mataMata.flatMap((f) => f.partidas)];
}

/** Partidas em que o participante está (pelo que já se sabe da chave). */
export function partidasDoParticipante(chave: ChaveMontada, id: string): PartidaChave[] {
  return partidasDaChave(chave).filter((p) => p.a.participanteId === id || p.b.participanteId === id);
}

const pontoValido = (n: number) => Number.isInteger(n) && n >= 0 && n <= 999;

/**
 * Confere um placar novo (ou a remoção, com `placar` null). Não deixa lançar em partida sem os dois lados, nem mudar um
 * resultado que já decidiu quem joga uma partida com placar mais adiante.
 */
export function validarPlacar(
  estrutura: EstruturaChave,
  placares: Placares,
  nomes: Record<string, string>,
  partidaId: string,
  placar: Placar | null,
): string[] {
  const antes = montarChave(estrutura, placares, nomes);
  const partida = partidasDaChave(antes).find((p) => p.id === partidaId);
  if (!partida) return ['Partida não encontrada nesta chave.'];
  if (partida.situacao === 'folga') return ['Essa partida é uma folga: o participante avança sem jogar.'];
  if (!partida.a.participanteId || !partida.b.participanteId) return ['Essa partida ainda não tem os dois lados definidos.'];

  if (placar) {
    if (!pontoValido(placar.a) || !pontoValido(placar.b)) return ['O placar precisa ser um número inteiro de 0 a 999 para cada lado.'];
    const finalizada = placar.finalizada !== false;
    const empate = placar.a === placar.b;
    const pen = placar.penaltis ?? null;
    if (estrutura.regras) {
      const erros = validarSets(estrutura.regras, placar);
      if (erros.length) return erros;
      if (placar.desempate || pen) return ['Partida em sets não tem desempate.'];
    } else if (placar.sets?.length || placar.atual) return ['Esta categoria não é disputada em sets.'];
    if ((!partida.eliminatoria || !empate) && (placar.desempate || pen)) return ['Desempate só vale no mata-mata com placar empatado.'];
    if (partida.eliminatoria && empate && (finalizada || pen || placar.desempate)) {
      if (!pen) return ['No mata-mata, empate precisa do placar do desempate (pênaltis, tie-break...).'];
      if (!pontoValido(pen.a) || !pontoValido(pen.b)) return ['O placar do desempate precisa ser um número inteiro de 0 a 999 para cada lado.'];
      if (pen.a === pen.b) return ['O desempate precisa ter um vencedor.'];
      if (placar.desempate !== (pen.a > pen.b ? 'a' : 'b')) return ['O vencedor do desempate não bate com o placar do desempate.'];
    }
  } else if (!partida.placar) return ['Essa partida ainda não tem placar.'];

  const novos = { ...placares };
  if (placar) novos[partidaId] = placar;
  else delete novos[partidaId];
  const depois = montarChave(estrutura, novos, nomes);
  const ladosAntes = new Map(partidasDaChave(antes).map((p) => [p.id, `${p.a.participanteId}|${p.b.participanteId}`]));
  const afetadas = partidasDaChave(depois).filter(
    (p) => p.id !== partidaId && novos[p.id] && ladosAntes.get(p.id) !== `${p.a.participanteId}|${p.b.participanteId}`,
  );
  if (afetadas.length) {
    return [`Esse placar muda quem joga ${afetadas.map((p) => p.rotulo).join(', ')}, que já tem resultado. Apague antes o placar dessa partida.`];
  }
  return [];
}

// ---------- contrato da API do painel ----------

export interface ParticipanteChaveAdmin {
  id: string;
  nome: string;
  /** Null quando foi cadastrado à mão no painel. */
  inscricaoId: string | null;
  protocolo: string | null;
  cabecaDeChave: boolean;
  situacao: SituacaoParticipanteChave;
  /** Está na chave sorteada. */
  naChave: boolean;
  /** Veio do check-in, mas a presença foi desfeita depois. */
  semCheckin: boolean;
  /** Desistente: nome de quem entrou no lugar. */
  substituto: string | null;
}

export interface ChaveamentoAdmin {
  categoriaId: string;
  categoria: string;
  modalidade: string;
  modalidadeSlug: string;
  eventoSlug: string;
  formato: FormatoChaveamento;
  grupos: number | null;
  classificados: number | null;
  /** ISO; null antes do primeiro sorteio. */
  sorteadoEm: string | null;
  sorteios: number;
  estrutura: EstruturaChave | null;
  /** Prova por tempo ou baterias com notas, no lugar da chave. */
  prova: Prova | null;
  placares: Placares;
  /** Hora e quadra de cada partida, lançadas no painel. */
  agenda: Agenda;
  participantes: ParticipanteChaveAdmin[];
  /** Já tem placar: não dá mais para refazer o sorteio nem incluir ninguém (só substituir desistentes). */
  travado: boolean;
  /** Mudanças na lista desde o sorteio (quem entra e quem sai): só valem refazendo o sorteio. */
  pendencias: { entram: number; saem: number };
  /** ISO da última mudança (o telão usa para saber se algo mudou). */
  /** Versão, estado e hora de cada partida com registro (contra sobrescrita entre duas pessoas). */
  registros: RegistrosPartidas;
  atualizadoEm: string;
}

export type SituacaoChaveamento = 'sem_sorteio' | 'sorteado' | 'em_andamento' | 'encerrado';

export const ROTULO_SITUACAO_CHAVEAMENTO: Record<SituacaoChaveamento, string> = {
  sem_sorteio: 'Sem sorteio',
  sorteado: 'Sorteado',
  em_andamento: 'Em andamento',
  encerrado: 'Encerrado',
};

export interface ResumoChaveamento {
  categoriaId: string;
  categoria: string;
  modalidade: string;
  modalidadeSlug: string;
  /** Inscrições confirmadas com check-in feito. */
  presentes: number;
  situacao: SituacaoChaveamento;
  formato: FormatoChaveamento | null;
  /** Prova em baterias (aí `formato` é null). */
  prova?: 'tempo' | 'notas' | null;
  /** Na lista de espera do chaveamento. */
  espera: number;
  /** Partidas com placar parcial agora (em andamento, ainda não finalizadas). Hora marcada sozinha não conta. */
  aoVivo: number;
}

// ---------- ligação com os resultados ----------

export interface ContextoResultado {
  /** AAAA-MM-DD dos jogos (o dia da prova). */
  dataISO: string;
  /** "9h", "14:30" ou "A definir". */
  horario: string;
  local: string;
}

export interface ResultadoDaChave {
  grupos: Grupo[] | null;
  mataMata: FaseMataMata[] | null;
  /** Só quando a chave terminou (tem campeão); antes disso, null (não mexe na classificação lançada). */
  classificacao: { posicao: number; nome: string }[] | null;
}

/**
 * Nomes únicos para os resultados (a tela de resultados não aceita a mesma equipe duas vezes no grupo): repetidos
 * ganham " (2)", " (3)"...
 */
export function nomesUnicos(ids: string[], nomes: Record<string, string>): Record<string, string> {
  const usados = new Map<string, number>();
  const saida: Record<string, string> = {};
  for (const id of ids) {
    const base = (nomes[id] ?? 'Participante removido').trim();
    const chave = base.toLocaleLowerCase('pt-BR');
    const n = (usados.get(chave) ?? 0) + 1;
    usados.set(chave, n);
    saida[id] = n === 1 ? base : `${base} (${n})`;
  }
  return saida;
}

function jogoDa(p: PartidaChave, rodada: number, ctx: ContextoResultado): Jogo {
  const encerrada = p.situacao === 'encerrada' && p.placar;
  const pen = encerrada ? (p.placar?.penaltis ?? null) : null;
  return {
    id: p.id,
    rodada,
    dataISO: ctx.dataISO,
    horario: ctx.horario,
    local: ctx.local,
    mandante: p.a.nome,
    visitante: p.b.nome,
    golsMandante: encerrada ? p.placar!.a : null,
    golsVisitante: encerrada ? p.placar!.b : null,
    penaltis: encerrada && pen ? { mandante: pen.a, visitante: pen.b } : null,
  };
}

/**
 * Converte a chave nos grupos, no mata-mata e (com campeão) na classificação final da tela de resultados. As folgas não
 * viram jogo. Classificação: no mata-mata, campeão, vice e depois quem caiu em cada fase, da mais adiantada para trás
 * (na mesma fase, pela ordem da chave); em todos contra todos, a tabela.
 */
export function resultadoDaChave(estrutura: EstruturaChave, placares: Placares, nomes: Record<string, string>, ctx: ContextoResultado): ResultadoDaChave {
  const unicos = nomesUnicos(participantesDaEstrutura(estrutura), nomes);
  const chave = montarChave(estrutura, placares, unicos);

  const grupos: Grupo[] | null = chave.grupos.length
    ? chave.grupos.map((g) => ({
        nome: g.nome,
        equipes: g.tabela.map((l) => l.nome),
        classificados: g.classificados > 0 ? g.classificados : 1,
        jogos: g.rodadas.flatMap((r) => r.partidas.map((p) => jogoDa(p, r.numero, ctx))),
      }))
    : null;

  const mataMata: FaseMataMata[] | null = chave.mataMata.length
    ? chave.mataMata
        .map((f, i) => ({ nome: f.nome, jogos: f.partidas.filter((p) => p.situacao !== 'folga').map((p) => jogoDa(p, i + 1, ctx)) }))
        .filter((f) => f.jogos.length > 0)
    : null;

  let classificacao: ResultadoDaChave['classificacao'] = null;
  if (chave.campeao) {
    const ordem: string[] = [];
    if (chave.mataMata.length) {
      ordem.push(chave.campeao.nome);
      for (let i = chave.mataMata.length - 1; i >= 0; i--) {
        for (const p of chave.mataMata[i].partidas) {
          if (p.situacao !== 'encerrada' || !p.vencedor) continue;
          const perdeu = p.vencedor === 'a' ? p.b : p.a;
          if (perdeu.participanteId && !ordem.includes(perdeu.nome)) ordem.push(perdeu.nome);
        }
      }
    } else {
      ordem.push(...chave.grupos[0].tabela.map((l) => l.nome));
    }
    classificacao = ordem.map((nome, i) => ({ posicao: i + 1, nome }));
  }

  return { grupos, mataMata, classificacao };
}
