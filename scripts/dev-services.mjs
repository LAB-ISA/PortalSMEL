// Garante o MySQL de pé e as migrations aplicadas antes do `pnpm dev`. O backend precisa do banco para responder e, sem ele, as rotas
// quebram com erro de conexão do Prisma. Este script sobe o serviço `mysql` do docker-compose.yml se nada estiver
// respondendo na porta 3306. Só serve para desenvolvimento local.
import { spawnSync } from "node:child_process";
import net from "node:net";
import { fileURLToPath } from "node:url";

export const MYSQL_HOST = "127.0.0.1";
export const MYSQL_PORT = 3306;

// true se algo já aceita conexão na porta (MySQL do compose, do Homebrew, de outro projeto...).
export function isPortOpen(port, host = MYSQL_HOST, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

export const MESSAGES = {
  already: `✔ MySQL já está respondendo em ${MYSQL_HOST}:${MYSQL_PORT}.`,
  starting: "→ Subindo o MySQL (docker compose up -d --wait mysql)...",
  started: "✔ MySQL no ar.",
  noDocker:
    "✖ O backend precisa de MySQL e o Docker não foi encontrado.\n" +
    "  Instale o Docker Desktop e abra-o, ou instale o MySQL direto: brew install mysql && brew services start mysql",
  dockerFailed:
    "✖ Não consegui subir o MySQL pelo Docker. O Docker Desktop está aberto?\n" +
    "  Abra o Docker Desktop e rode `pnpm dev` de novo (ou veja o erro acima).",
};

// `run` é injetável para testar sem Docker de verdade. Devolve o código de saída do processo (ou null se não existir).
export function defaultRun(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  return result.error ? null : result.status;
}

export async function ensureMysql({ isOpen = isPortOpen, run = defaultRun, log = console.log } = {}) {
  if (await isOpen(MYSQL_PORT)) {
    log(MESSAGES.already);
    return 0;
  }

  const hasDocker = run("docker", ["--version"]) === 0;
  if (!hasDocker) {
    log(MESSAGES.noDocker);
    return 1;
  }

  log(MESSAGES.starting);
  const code = run("docker", ["compose", "up", "-d", "--wait", "mysql"]);
  if (code !== 0) {
    log(MESSAGES.dockerFailed);
    return 1;
  }
  log(MESSAGES.started);
  return 0;
}

export const MENSAGENS_MIGRATIONS = {
  emDia: "✔ Banco em dia com as migrations.",
  aplicando: (nomes) => `→ Migrations novas ainda não aplicadas no seu banco: ${nomes.join(", ")}. Aplicando (prisma migrate deploy)...`,
  aplicadas: "✔ Migrations aplicadas.",
  falhou:
    "✖ Não consegui aplicar as migrations. A API pode dar erro até isso ser resolvido.\n" +
    "  Rode `pnpm --filter festival-verao-back db:deploy` e veja a mensagem do Prisma.",
  naoConferiu:
    "⚠ Não consegui conferir as migrations (o banco está de pé?). Se a API der erro de coluna ou tabela,\n" +
    "  rode `pnpm --filter festival-verao-back db:deploy`.",
};

const PRISMA_DO_BACK = ["--filter", "festival-verao-back", "exec", "prisma"];

export function statusPadrao() {
  const r = spawnSync("pnpm", [...PRISMA_DO_BACK, "migrate", "status"], { encoding: "utf8" });
  return { code: r.error ? null : r.status, saida: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

export function deployPadrao() {
  return defaultRun("pnpm", [...PRISMA_DO_BACK, "migrate", "deploy"]);
}

/**
 * Confere as migrations com `prisma migrate status` e aplica as pendentes com `migrate deploy` (só aplica o que está
 * versionado; nunca apaga dados). Nunca impede o dev de subir: se não der, explica o que rodar.
 */
export async function aplicarMigrationsPendentes({ status = statusPadrao, deploy = deployPadrao, log = console.log } = {}) {
  const { code, saida } = status();
  if (code === 0) {
    log(MENSAGENS_MIGRATIONS.emDia);
    return 0;
  }
  const bloco = /have not yet been applied:\s*\n([\s\S]*?)(?:\n\s*\n|$)/.exec(saida);
  if (!bloco) {
    log(MENSAGENS_MIGRATIONS.naoConferiu);
    return 0;
  }
  const nomes = bloco[1].split("\n").map((l) => l.trim()).filter((l) => /^\d{14}_/.test(l));
  log(MENSAGENS_MIGRATIONS.aplicando(nomes));
  log(deploy() === 0 ? MENSAGENS_MIGRATIONS.aplicadas : MENSAGENS_MIGRATIONS.falhou);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const codigo = await ensureMysql();
  if (codigo !== 0) process.exit(codigo);
  process.exit(await aplicarMigrationsPendentes());
}
