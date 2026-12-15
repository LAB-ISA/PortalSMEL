// Teste de carga da abertura das inscrições: muita gente pedindo a mesma categoria no mesmo segundo.
// Roda só contra a API de teste (`node scripts/e2e-api.mjs`, porta 3334, banco festival_verao_e2e).
//   pnpm carga:abertura                       300 contas, 20 vagas
//   pnpm carga:abertura -- --contas 500 --vagas 50
// Passos: cria um evento de teste publicado (fechado), uma categoria e as contas confirmadas direto no banco; faz o
// login de todas; marca a abertura para daqui a poucos segundos; na hora, todas mandam POST /inscricoes juntas; confere
// no banco; mostra os tempos; apaga tudo o que criou (também quando algo dá errado no meio).
import { randomUUID } from "node:crypto";
import http from "node:http";
import https from "node:https";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerUrlDev, urlDoBancoE2e } from "../e2e-api.mjs";
import { bancoDeTesteOk, conferirResultado, contarPorCodigo, estatisticas, lerOpcoes } from "./carga.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const doBack = createRequire(path.join(RAIZ, "apps/api/package.json"));
const API = process.env.CARGA_API_URL ?? "http://localhost:3334/api";
const SENHA = "CargaAbertura2027!";
const LOGINS_JUNTOS = 20;
const ESPERA_ABERTURA_MS = 3_000;

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** CPF com dígitos verificadores válidos; o prefixo 999 + número da conta evita bater com as contas do seed. */
function cpfDeTeste(rodada, i) {
  const base = `999${String(rodada).padStart(2, "0")}${String(i).padStart(4, "0")}`.slice(0, 9);
  const dv = (digitos) => {
    const soma = [...digitos].reduce((s, d, k) => s + Number(d) * (digitos.length + 1 - k), 0);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base);
  return `${base}${d1}${dv(base + d1)}`;
}

/** IP próprio por conta (a API de teste confia no X-Forwarded-For), como pessoas diferentes atrás do nginx. */
const ipDaConta = (i) => `10.77.${Math.floor(i / 250)}.${(i % 250) + 1}`;

/**
 * Conexões reaproveitadas e no máximo CONEXOES abertas ao mesmo tempo, como o servidor do Next (que fala com a API) faz.
 * Sem isso, num Mac, 300 conexões novas no mesmo instante estouram a fila do sistema (somaxconn 128) e voltam
 * ECONNREFUSED sem a API nem ter visto o pedido: mediríamos o computador, não a API.
 */
const CONEXOES = 100;
const clienteHttp = API.startsWith("https:") ? https : http;
const agente = new clienteHttp.Agent({ keepAlive: true, maxSockets: CONEXOES });

function pedir(caminho, { metodo = "GET", corpo, token, ip }) {
  const inicio = performance.now();
  const dados = corpo ? JSON.stringify(corpo) : undefined;
  return new Promise((resolver) => {
    const fim = (codigo, texto) => resolver({ codigo, ms: performance.now() - inicio, texto });
    const req = clienteHttp.request(
      `${API}${caminho}`,
      {
        method: metodo,
        agent: agente,
        timeout: 60_000,
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": ip,
          ...(dados ? { "content-length": Buffer.byteLength(dados) } : {}),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let texto = "";
        res.setEncoding("utf8");
        res.on("data", (parte) => (texto += parte));
        res.on("end", () => fim(res.statusCode, texto));
        res.on("error", (e) => fim(null, String(e)));
      },
    );
    req.on("timeout", () => req.destroy(new Error("tempo esgotado (60 s)")));
    req.on("error", (e) => fim(null, `${e.message}${e.code ? ` (${e.code})` : ""}`));
    if (dados) req.write(dados);
    req.end();
  });
}

async function emLotes(itens, tamanho, fazer) {
  const saida = [];
  for (let i = 0; i < itens.length; i += tamanho) {
    saida.push(...(await Promise.all(itens.slice(i, i + tamanho).map(fazer))));
  }
  return saida;
}

async function preparar(prisma, bcrypt, { contas, vagas }) {
  const rodada = Math.floor(Math.random() * 100);
  const marca = randomUUID().slice(0, 8);
  const longe = new Date(Date.now() + 365 * 24 * 3600 * 1000);
  const evento = await prisma.evento.create({
    data: {
      slug: `carga-${marca}`,
      nome: `Teste de carga ${marca}`,
      edicao: "2027",
      resumo: "Evento criado pelo teste de carga; é apagado no fim.",
      periodo: "Teste",
      local: "Teste",
      dataInicio: longe,
      dataFim: longe,
      publicado: true,
      inscricoesInicio: longe,
    },
  });
  const modalidade = await prisma.modalidade.create({
    data: {
      eventoId: evento.id,
      nome: "Carga",
      slug: "carga",
      local: "Teste",
      dataResumo: "Teste",
      horarioResumo: "Teste",
      cor: "azul",
      icone: "trofeu",
    },
  });
  // Mesmos documentos de uma modalidade real do Festival: a inscrição recalcula a situação de cada um.
  const modelo = await prisma.modalidade.findFirst({
    where: { evento: { slug: "festival-de-verao-2027" }, documentos: { some: {} } },
    select: { documentos: { select: { tipoId: true, ordem: true } } },
  });
  if (modelo) {
    await prisma.modalidadeDocumento.createMany({
      data: modelo.documentos.map((d) => ({ modalidadeId: modalidade.id, ...d })),
    });
  }
  const categoria = await prisma.categoria.create({
    data: { modalidadeId: modalidade.id, nome: "Livre", slug: "livre", limiteVagas: vagas },
  });

  const hash = await bcrypt.hash(SENHA, 10);
  const pessoas = Array.from({ length: contas }, (_, i) => ({
    id: randomUUID(),
    nomeCompleto: `Pessoa Carga ${i + 1}`,
    cpf: cpfDeTeste(rodada, i),
    email: `carga-${marca}-${i + 1}@carga.invalid`,
    passwordHash: hash,
    dataNascimento: new Date("1990-05-10"),
    emailConfirmadoEm: new Date(),
    aceiteTermosEm: new Date(),
  }));
  await prisma.user.createMany({ data: pessoas });
  return { evento, categoria, pessoas };
}

async function limpar(prisma, criado) {
  if (!criado) return;
  const { evento, categoria, pessoas } = criado;
  await prisma.inscricao.deleteMany({ where: { categoriaId: categoria.id } });
  await prisma.categoria.deleteMany({ where: { id: categoria.id } });
  await prisma.modalidade.deleteMany({ where: { eventoId: evento.id } });
  await prisma.evento.deleteMany({ where: { id: evento.id } });
  await prisma.user.deleteMany({ where: { id: { in: pessoas.map((p) => p.id) } } });
}

function mostrarTempos(titulo, respostas) {
  const e = estatisticas(respostas.map((r) => r.ms));
  const f = (n) => `${Math.round(n)} ms`;
  console.log(`  ${titulo}: ${e.n} pedidos · mediana ${f(e.mediana)} · p95 ${f(e.p95)} · máximo ${f(e.max)}`);
  console.log(`    por código: ${JSON.stringify(contarPorCodigo(respostas.map((r) => r.codigo)))}`);
}

async function principal() {
  const opcoes = lerOpcoes(process.argv.slice(2).filter((a) => a !== "--"));
  const databaseUrl = process.env.E2E_DATABASE_URL ?? urlDoBancoE2e(lerUrlDev());
  if (!bancoDeTesteOk(databaseUrl)) {
    console.error("✖ O teste de carga só roda num banco cujo nome termina em _e2e (ele cria e apaga dados).");
    process.exit(1);
  }
  const saude = await pedir("/health", { ip: "10.77.255.1" });
  if (saude.codigo !== 200) {
    console.error(`✖ A API de teste não respondeu em ${API}/health. Suba antes com: node scripts/e2e-api.mjs`);
    process.exit(1);
  }

  const { PrismaClient } = doBack("@prisma/client");
  const bcrypt = doBack("bcryptjs");
  const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  let criado;
  let tudoCerto = false;
  try {
    console.log(`→ Preparando ${opcoes.contas} contas e uma categoria com ${opcoes.vagas} vagas...`);
    criado = await preparar(prisma, bcrypt, opcoes);
    const { evento, categoria, pessoas } = criado;

    console.log("→ Entrando com todas as contas antes da abertura...");
    const logins = await emLotes(pessoas, LOGINS_JUNTOS, (p, i) =>
      pedir("/auth/login", { metodo: "POST", corpo: { email: p.email, senha: SENHA }, ip: ipDaConta(i) }),
    );
    const tokens = logins.map((l) => (l.codigo === 200 || l.codigo === 201 ? JSON.parse(l.texto).accessToken : null));
    if (tokens.some((t) => !t)) {
      console.error(`✖ ${tokens.filter((t) => !t).length} login(s) falharam: ${logins.find((l) => !tokens[logins.indexOf(l)])?.texto}`);
      return;
    }

    const abreEm = new Date(Date.now() + ESPERA_ABERTURA_MS);
    await prisma.evento.update({ where: { id: evento.id }, data: { inscricoesInicio: abreEm } });
    console.log(`→ Abertura às ${abreEm.toLocaleTimeString("pt-BR")}; todos pedem a vaga no mesmo instante...`);
    await esperar(abreEm.getTime() - Date.now() + 50);

    const corpo = {
      categoriaId: categoria.id,
      responsavelCompete: true,
      camiseta: "M",
      aceiteRegulamento: true,
      aceiteTermo: true,
      aceiteImagem: false,
      integrantes: [],
    };
    const inicio = performance.now();
    const inscricoes = await Promise.all(
      tokens.map((token, i) => pedir("/inscricoes", { metodo: "POST", corpo, token, ip: ipDaConta(i) })),
    );
    const totalMs = performance.now() - inicio;

    const linhas = await prisma.inscricao.findMany({
      where: { categoriaId: categoria.id },
      select: { userId: true, status: true },
    });
    const checagens = conferirResultado({ vagas: opcoes.vagas, linhas, codigos: inscricoes.map((r) => r.codigo) });

    console.log("\nResultado");
    mostrarTempos("Login (antes da abertura)", logins);
    mostrarTempos("Inscrição (na abertura)", inscricoes);
    console.log(`  Todas as respostas chegaram em ${(totalMs / 1000).toFixed(1)} s`);
    const erros = inscricoes.filter((r) => r.codigo !== 201);
    const mensagens = contarPorCodigo([]);
    for (const r of erros) {
      const chave = `${r.codigo ?? "falha"}: ${r.texto.slice(0, 160)}`;
      mensagens[chave] = (mensagens[chave] ?? 0) + 1;
    }
    for (const [mensagem, vezes] of Object.entries(mensagens)) console.log(`    ${vezes}× ${mensagem}`);
    console.log("\nConferências no banco");
    for (const c of checagens) console.log(`  ${c.ok ? "✔" : "✖"} ${c.texto}`);
    tudoCerto = checagens.every((c) => c.ok);
  } finally {
    console.log("\n→ Apagando o que o teste criou...");
    await limpar(prisma, criado);
    await prisma.$disconnect();
    agente.destroy();
  }
  process.exit(tudoCerto ? 0 : 1);
}

await principal();
