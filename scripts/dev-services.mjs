// Garante o MySQL de pé antes do `pnpm dev`. O backend precisa do banco para responder e, sem ele, as rotas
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exit(await ensureMysql());
}
