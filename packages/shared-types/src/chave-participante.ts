import { partidasDaChave, partidasDoParticipante } from './chaveamento';
import type { ChaveMontada, PartidaChave, Placar } from './chaveamento';
import { bateriaDaVez, classificacaoDaProva, provaEncerrada, rotuloDaBateria, tabelaDaBateria, temMarca, type EstadoBateria, type LinhaBateria, type Prova, type TipoProva } from './prova';
import { estadoAtual, type EstadoPartida, type RegistrosPartidas } from './placar';

/**
 * O chaveamento visto de fora do painel: o placar ao vivo do evento (público) e a "Minha chave" do atleta (na conta).
 * Tudo sai da chave já montada (`montarChave`) e da agenda (hora e quadra de cada partida, lançadas no painel).
 */

/** Hora e quadra de uma partida. Vazio = ainda não definido. */
export interface AgendaPartida {
  horario: string | null;
  quadra: string | null;
}

/** Agenda das partidas de uma categoria, pelo id da partida. */
export type Agenda = Record<string, AgendaPartida>;

export const MAX_HORARIO_PARTIDA = 20;
export const MAX_QUADRA_PARTIDA = 60;

/** Texto de horário/quadra limpo: sem espaços sobrando e null quando vazio. */
export function textoAgenda(valor: string | null | undefined, max: number): string | null {
  const limpo = (valor ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  return limpo || null;
}

// ---------- placar ao vivo (página do evento) ----------

export interface PartidaPublica {
  id: string;
  rotulo: string;
  a: string;
  b: string;
  placar: Placar | null;
  vencedor: 'a' | 'b' | null;
  situacao: 'pronta' | 'em_andamento' | 'encerrada';
  /** Estado registrado da partida. Hora marcada não é início: só o Controle de Partidas põe a partida em andamento. */
  estado: EstadoPartida;
  /** Hora real em que o placar foi lançado; null quando não se sabe (placar antigo) ou ainda não acabou. */
  finalizadaEm: string | null;
  horario: string | null;
  quadra: string | null;
}

export type SituacaoAoVivo = 'sorteado' | 'em_andamento' | 'encerrado';

export const ROTULO_SITUACAO_AO_VIVO: Record<SituacaoAoVivo, string> = {
  sorteado: 'Sorteio feito',
  em_andamento: 'Em andamento',
  encerrado: 'Encerrado',
};

export interface AoVivoCategoria {
  categoriaId: string;
  categoria: string;
  modalidade: string;
  modalidadeSlug: string;
  situacao: SituacaoAoVivo;
  campeao: string | null;
  /** Partidas em andamento: placar parcial lançado (ainda não finalizada) ou marcada como em andamento/pausada. */
  emAndamento: PartidaPublica[];
  /** Partidas com os dois lados definidos e sem placar, na ordem em que vão acontecer. */
  proximas: PartidaPublica[];
  /** Últimos resultados: os de hora conhecida, do mais recente ao mais antigo; depois os antigos sem hora. */
  recentes: PartidaPublica[];
  encerradas: number;
  total: number;
  /** Prova em baterias: aí não há partidas (as listas acima ficam vazias). */
  prova?: ProvaPublica;
}

export interface BateriaPublica {
  id: string;
  rotulo: string;
  estado: EstadoBateria;
  horario: string | null;
  quadra: string | null;
  linhas: LinhaBateria[];
}

export interface ProvaPublica {
  tipo: TipoProva;
  /** A bateria em andamento, a próxima ou a última. */
  daVez: string | null;
  baterias: BateriaPublica[];
  /** Pódio, só com a prova encerrada. */
  podio: { posicao: number; nome: string }[];
}

export function aoVivoDaProva(
  prova: Prova,
  nomes: Record<string, string>,
  agenda: Agenda,
): Pick<AoVivoCategoria, 'situacao' | 'campeao' | 'emAndamento' | 'proximas' | 'recentes' | 'encerradas' | 'total' | 'prova'> {
  const baterias = prova.fases.flatMap((f, fase) =>
    f.map((b, i): BateriaPublica => ({
      id: b.id,
      rotulo: rotuloDaBateria(prova, fase, i + 1),
      estado: b.estado,
      horario: agenda[b.id]?.horario ?? null,
      quadra: agenda[b.id]?.quadra ?? null,
      linhas: tabelaDaBateria(prova, b, nomes),
    })),
  );
  const podio = (classificacaoDaProva(prova, nomes) ?? []).slice(0, 3).map((x) => ({ posicao: x.posicao, nome: x.nome }));
  return {
    situacao: provaEncerrada(prova) ? 'encerrado' : temMarca(prova) ? 'em_andamento' : 'sorteado',
    campeao: podio[0]?.nome ?? null,
    emAndamento: [],
    proximas: [],
    recentes: [],
    encerradas: baterias.filter((b) => b.estado === 'finalizada').length,
    total: baterias.length,
    prova: { tipo: prova.regras.tipo, daVez: bateriaDaVez(prova)?.bateria.id ?? null, baterias, podio },
  };
}

export interface AoVivoEvento {
  categorias: AoVivoCategoria[];
  /** ISO da última mudança de chave, placar ou agenda do evento (não a hora em que a página foi montada). */
  atualizadoEm: string;
  /** Muda sempre que o conteúdo muda: a página pública só se remonta quando ela muda. */
  versao: string;
}

/** Resposta leve que a página pública consulta a cada poucos segundos. */
export interface VersaoAoVivo {
  versao: string;
}

function partidaPublica(p: PartidaChave, agenda: Agenda, registros: RegistrosPartidas): PartidaPublica {
  const a = agenda[p.id];
  const r = registros[p.id];
  const encerrada = p.situacao === 'encerrada';
  const parcial = p.situacao === 'em_andamento';
  return {
    id: p.id,
    rotulo: p.rotulo,
    a: p.a.nome,
    b: p.b.nome,
    placar: p.placar,
    vencedor: p.vencedor,
    situacao: encerrada ? 'encerrada' : parcial ? 'em_andamento' : 'pronta',
    estado: estadoAtual(r?.estado, p.placar),
    finalizadaEm: encerrada ? (r?.finalizadaEm ?? null) : null,
    horario: a?.horario ?? null,
    quadra: a?.quadra ?? null,
  };
}

/**
 * Ordem dos últimos resultados: hora real de finalização, da mais recente para a mais antiga. Os placares sem hora
 * conhecida (antigos) vêm depois, na ordem da chave (fase mais adiantada primeiro). Não inventa hora para eles.
 */
export function ordenarRecentes(encerradas: PartidaPublica[]): PartidaPublica[] {
  const comHora = encerradas.filter((p) => p.finalizadaEm).sort((x, y) => (y.finalizadaEm ?? '').localeCompare(x.finalizadaEm ?? ''));
  const semHora = encerradas.filter((p) => !p.finalizadaEm).reverse();
  return [...comHora, ...semHora];
}

/** Resumo de uma chave para o placar ao vivo: o que vem a seguir e o que acabou de sair. Folgas não contam como jogo. */
export function aoVivoDaChave(
  chave: ChaveMontada,
  agenda: Agenda,
  limite = 4,
  registros: RegistrosPartidas = {},
): Pick<AoVivoCategoria, 'situacao' | 'campeao' | 'emAndamento' | 'proximas' | 'recentes' | 'encerradas' | 'total'> {
  const jogos = partidasDaChave(chave).filter((p) => p.situacao !== 'folga');
  const publicas = jogos.map((p) => partidaPublica(p, agenda, registros));
  const encerradas = publicas.filter((p) => p.situacao === 'encerrada');
  const emAndamento = publicas.filter((p) => p.estado === 'em_andamento' || p.estado === 'pausada');
  const rolando = new Set(emAndamento.map((p) => p.id));
  return {
    situacao: chave.campeao ? 'encerrado' : chave.temPlacar || emAndamento.length ? 'em_andamento' : 'sorteado',
    campeao: chave.campeao?.nome ?? null,
    emAndamento,
    proximas: chave.proximas
      .filter((p) => !rolando.has(p.id))
      .slice(0, limite)
      .map((p) => partidaPublica(p, agenda, registros)),
    recentes: ordenarRecentes(encerradas).slice(0, limite),
    encerradas: encerradas.length,
    total: jogos.length,
  };
}

// ---------- minha chave (conta do atleta) ----------

export type SituacaoMinhaChave =
  | 'aguardando_check_in'
  | 'aguardando_sorteio'
  | 'lista_espera'
  | 'sorteado'
  | 'em_andamento'
  | 'eliminado'
  | 'campeao'
  | 'encerrado'
  | 'desistente';

export const ROTULO_SITUACAO_MINHA_CHAVE: Record<SituacaoMinhaChave, string> = {
  aguardando_check_in: 'Aguardando o check-in',
  aguardando_sorteio: 'Aguardando o sorteio',
  lista_espera: 'Na lista de espera da chave',
  sorteado: 'Sorteio feito',
  em_andamento: 'Em andamento',
  eliminado: 'Eliminado',
  campeao: 'Campeão',
  encerrado: 'Campeonato encerrado',
  desistente: 'Fora da chave',
};

export interface PartidaMinhaChave {
  id: string;
  rotulo: string;
  /** Nome do adversário, ou o que vai defini-lo ("Vencedor de Semifinal 1"). */
  adversario: string;
  adversarioDefinido: boolean;
  situacao: PartidaChave['situacao'];
  /** Placar do ponto de vista do atleta (`meu` x `dele`). */
  /** `sets` (partidas em sets): os pontos de cada set, os do atleta primeiro; `meu` x `dele` contam os sets. */
  placar: { meu: number; dele: number; meuDesempate: number | null; deleDesempate: number | null; sets?: string } | null;
  resultado: 'venceu' | 'perdeu' | 'empatou' | null;
  horario: string | null;
  quadra: string | null;
  /** Prova em baterias: a marca e a posição do atleta na bateria. */
  bateria?: { marca: string; posicao: number | null };
}

export interface MinhaChave {
  inscricaoId: string;
  eventoSlug: string;
  modalidade: string;
  categoria: string;
  situacao: SituacaoMinhaChave;
  /** Nome com que o atleta (ou a equipe) aparece na chave. */
  nome: string | null;
  partidas: PartidaMinhaChave[];
  /** A próxima partida a jogar (ou a que espera o adversário). Null sem partida pendente. */
  proxima: PartidaMinhaChave | null;
  /** AAAA-MM-DD do dia da prova e o horário/local da categoria, para quando a partida ainda não tem hora ou quadra. */
  dia: string | null;
  horarioPadrao: string | null;
  local: string;
}

/** Partidas do participante, do ponto de vista dele, e em que pé ele está na chave. */
export function minhaChaveDaChave(
  chave: ChaveMontada,
  participanteId: string,
  agenda: Agenda,
): { situacao: SituacaoMinhaChave; partidas: PartidaMinhaChave[]; proxima: PartidaMinhaChave | null } {
  const suas = partidasDoParticipante(chave, participanteId);
  const partidas = suas.map((p): PartidaMinhaChave => {
    const euSouA = p.a.participanteId === participanteId;
    const eu = euSouA ? 'a' : 'b';
    const ele = euSouA ? p.b : p.a;
    const pen = p.placar?.penaltis ?? null;
    const ag = agenda[p.id];
    return {
      id: p.id,
      rotulo: p.rotulo,
      adversario: ele.nome,
      adversarioDefinido: !!ele.participanteId,
      situacao: p.situacao,
      placar: p.placar
        ? {
            meu: p.placar[eu],
            dele: p.placar[euSouA ? 'b' : 'a'],
            meuDesempate: pen ? pen[eu] : null,
            deleDesempate: pen ? pen[euSouA ? 'b' : 'a'] : null,
            ...(p.placar.sets
              ? { sets: [...p.placar.sets, ...(p.placar.atual ? [p.placar.atual] : [])].map((s) => `${s[eu]}-${s[euSouA ? 'b' : 'a']}`).join(', ') }
              : {}),
          }
        : null,
      resultado: p.situacao !== 'encerrada' ? null : p.vencedor === eu ? 'venceu' : p.vencedor ? 'perdeu' : 'empatou',
      horario: ag?.horario ?? null,
      quadra: ag?.quadra ?? null,
    };
  });

  const proxima =
    partidas.find((p) => p.situacao === 'em_andamento') ??
    partidas.find((p) => p.situacao === 'pronta') ??
    partidas.find((p) => p.situacao === 'aguardando') ??
    null;

  let situacao: SituacaoMinhaChave;
  if (chave.campeao?.participanteId === participanteId) situacao = 'campeao';
  else if (partidas.some((p) => p.situacao === 'encerrada' && p.resultado === 'perdeu' && suas.find((s) => s.id === p.id)?.eliminatoria)) {
    situacao = 'eliminado';
  } else if (chave.mataMata.length > 0 && chave.grupos.length > 0 && chave.grupos.every((g) => g.completo) && !partidas.some((p) => suas.find((s) => s.id === p.id)?.eliminatoria)) {
    // Os grupos acabaram e ele não aparece no mata-mata: não passou.
    situacao = 'eliminado';
  } else if (chave.campeao) situacao = 'encerrado';
  else if (chave.temPlacar) situacao = 'em_andamento';
  else situacao = 'sorteado';

  return { situacao, partidas, proxima };
}

/** A "Minha chave" numa prova em baterias: as baterias do atleta no lugar das partidas. */
export function minhaProva(
  prova: Prova,
  participanteId: string,
  nomes: Record<string, string>,
  agenda: Agenda,
): { situacao: SituacaoMinhaChave; partidas: PartidaMinhaChave[]; proxima: PartidaMinhaChave | null } {
  const partidas = prova.fases.flatMap((f, fase) =>
    f.flatMap((b, i): PartidaMinhaChave[] => {
      if (!b.participantes.includes(participanteId)) return [];
      const linha = tabelaDaBateria(prova, b, nomes).find((l) => l.participanteId === participanteId)!;
      const outros = b.participantes.length - 1;
      return [
        {
          id: b.id,
          rotulo: rotuloDaBateria(prova, fase, i + 1),
          adversario: `mais ${outros} ${outros === 1 ? 'atleta' : 'atletas'}`,
          adversarioDefinido: true,
          situacao: b.estado === 'finalizada' ? 'encerrada' : b.estado === 'em_andamento' ? 'em_andamento' : 'pronta',
          placar: null,
          resultado: null,
          horario: agenda[b.id]?.horario ?? null,
          quadra: agenda[b.id]?.quadra ?? null,
          bateria: { marca: linha.marca, posicao: linha.posicao },
        },
      ];
    }),
  );
  const proxima = partidas.find((p) => p.situacao !== 'encerrada') ?? null;
  const podio = classificacaoDaProva(prova, nomes);
  // Fora: a fase seguinte já foi montada e o atleta não está nela.
  const ultimaFaseDele = prova.fases.reduce((u, f, i) => (f.some((b) => b.participantes.includes(participanteId)) ? i : u), 0);
  const situacao: SituacaoMinhaChave = podio
    ? podio[0]?.participanteId === participanteId
      ? 'campeao'
      : 'encerrado'
    : ultimaFaseDele < prova.fases.length - 1
      ? 'eliminado'
      : temMarca(prova)
        ? 'em_andamento'
        : 'sorteado';
  return { situacao, partidas, proxima };
}
