// Funções puras do teste de carga da abertura (scripts/carga/abertura.mjs); testadas em carga.test.mjs.

/** Mesmos status que ocupam vaga na API (apps/api/src/common/constants/inscricao-vagas.constants.ts). */
export const STATUS_QUE_OCUPAM_VAGA = [
  "AGUARDANDO_EQUIPE",
  "AGUARDANDO_AUTORIZACAO",
  "PENDENTE_DOCUMENTOS",
  "EM_ANALISE",
  "CONFIRMADA",
];

export const MAX_CONTAS = 500;

/** O teste cria e apaga dados: só roda num banco cujo nome termina em _e2e. */
export function bancoDeTesteOk(url) {
  if (!url) return false;
  try {
    const nome = new URL(url).pathname.replace(/^\//, "");
    return /_e2e$/.test(nome);
  } catch {
    return false;
  }
}

/** Posição (nearest-rank) de um percentil numa lista já ordenada. */
function percentil(ordenados, p) {
  return ordenados[Math.max(0, Math.ceil((p / 100) * ordenados.length) - 1)];
}

export function estatisticas(tempos) {
  if (tempos.length === 0) return { n: 0, mediana: 0, p95: 0, max: 0 };
  const ordenados = [...tempos].sort((a, b) => a - b);
  return {
    n: ordenados.length,
    mediana: percentil(ordenados, 50),
    p95: percentil(ordenados, 95),
    max: ordenados[ordenados.length - 1],
  };
}

/** `null` é o pedido que nem chegou a ter resposta (conexão recusada, tempo esgotado). */
export function contarPorCodigo(codigos) {
  const contagem = {};
  for (const c of codigos) {
    const chave = c === null ? "falha" : String(c);
    contagem[chave] = (contagem[chave] ?? 0) + 1;
  }
  return contagem;
}

export function lerOpcoes(argv) {
  const opcoes = { contas: 300, vagas: 20 };
  for (let i = 0; i < argv.length; i += 2) {
    const nome = argv[i].replace(/^--/, "");
    if (!(nome in opcoes)) throw new Error(`Opção desconhecida: ${argv[i]} (use --contas e --vagas).`);
    opcoes[nome] = Number(argv[i + 1]);
  }
  if (!Number.isInteger(opcoes.contas) || opcoes.contas < 1 || opcoes.contas > MAX_CONTAS) {
    throw new Error(`--contas precisa ser um número inteiro entre 1 e ${MAX_CONTAS}.`);
  }
  if (!Number.isInteger(opcoes.vagas) || opcoes.vagas < 1) {
    throw new Error("--vagas precisa ser um número inteiro maior que zero.");
  }
  return opcoes;
}

/**
 * Confere o que ficou no banco depois da abertura.
 * `linhas`: inscrições da categoria de teste ({ userId, status }); `codigos`: status HTTP de cada POST (null = sem resposta).
 */
export function conferirResultado({ vagas, linhas, codigos }) {
  const ocupam = linhas.filter((l) => STATUS_QUE_OCUPAM_VAGA.includes(l.status)).length;
  const fila = linhas.filter((l) => l.status === "LISTA_ESPERA").length;
  const outras = linhas.length - ocupam - fila;
  const pessoas = new Set(linhas.map((l) => l.userId)).size;
  const aceitas = codigos.filter((c) => c === 201).length;
  const erros500 = codigos.filter((c) => c !== null && c >= 500).length;
  const semResposta = codigos.filter((c) => c === null).length;

  return [
    { id: "vagas-nao-passam", ok: ocupam <= vagas, texto: `Ocupando vaga: ${ocupam} de ${vagas}` },
    {
      id: "fila-so-com-vagas-cheias",
      ok: fila === 0 || ocupam >= vagas,
      texto: `Lista de espera: ${fila}${fila > 0 && ocupam < vagas ? " (com vaga sobrando!)" : ""}`,
    },
    { id: "status-esperados", ok: outras === 0, texto: `Em outro status: ${outras}` },
    { id: "duplicadas", ok: pessoas === linhas.length, texto: `Pessoas com mais de uma inscrição: ${linhas.length - pessoas}` },
    { id: "respostas-batem", ok: aceitas === linhas.length, texto: `Respostas 201: ${aceitas}, inscrições no banco: ${linhas.length}` },
    { id: "erros-500", ok: erros500 === 0, texto: `Erros 5xx: ${erros500}` },
    { id: "sem-resposta", ok: semResposta === 0, texto: `Pedidos sem resposta: ${semResposta}` },
  ];
}
