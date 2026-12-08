import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, type APIRequestContext, type BrowserContext } from "@playwright/test";
import { gerarCpf } from "./sessoes";

/** Mesma API e mesmo arquivo de e-mails de scripts/e2e-api.mjs (ARQUIVO_EMAILS_E2E). */
export const API = "http://localhost:3334/api";
const ARQUIVO_EMAILS = path.resolve(__dirname, "../../backend/storage-e2e/emails.jsonl");
const SITE = "http://localhost:3200";

interface EmailCapturado {
  to: string;
  subject: string;
  text: string;
}

function emailsPara(para: string): EmailCapturado[] {
  if (!existsSync(ARQUIVO_EMAILS)) return [];
  return readFileSync(ARQUIVO_EMAILS, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as EmailCapturado)
    .filter((e) => e.to === para);
}

/** Espera chegar para `para` um e-mail com um link que case com `caminho` e devolve o link (só o caminho). */
export async function linkDoEmail(para: string, caminho: RegExp): Promise<string> {
  let link = "";
  await expect
    .poll(
      () => {
        for (const e of emailsPara(para).reverse()) {
          const achado = e.text.match(/https?:\/\/\S+/g)?.find((u) => caminho.test(u));
          if (achado) {
            link = achado.replace(/^https?:\/\/[^/]+/, "");
            return true;
          }
        }
        return false;
      },
      { message: `e-mail para ${para} com link ${caminho}`, timeout: 10_000 },
    )
    .toBe(true);
  return link;
}

export interface ContaTeste {
  nome: string;
  email: string;
  cpf: string;
  token: string;
}

/** Conta nova e já confirmada (pelo link do e-mail capturado). Única a cada execução: os testes podem rodar juntos. */
export async function criarContaConfirmada(request: APIRequestContext, nome = "Ana Teste"): Promise<ContaTeste> {
  const sufixo = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const conta = { nome: `${nome} ${sufixo.slice(-4)}`, email: `e2e.${sufixo}@teste.exemplo`, cpf: gerarCpf() };
  const cadastro = await request.post(`${API}/users/cadastro`, {
    data: { nomeCompleto: conta.nome, email: conta.email, cpf: conta.cpf, dataNascimento: "1995-04-10", senha: "segredo123", aceiteTermos: true },
  });
  expect(cadastro.ok(), await cadastro.text()).toBe(true);
  const link = await linkDoEmail(conta.email, /confirmar-email\?token=/);
  const token = new URL(link, SITE).searchParams.get("token");
  const confirmado = await request.post(`${API}/users/confirmar-email`, { data: { token } });
  expect(confirmado.ok(), await confirmado.text()).toBe(true);
  const { accessToken } = (await confirmado.json()) as { accessToken: string };
  return { ...conta, token: accessToken };
}

/** Põe a sessão da conta no navegador (o mesmo cookie httpOnly que o login grava). */
export async function entrarComo(context: BrowserContext, conta: ContaTeste): Promise<void> {
  await context.addCookies([{ name: "sessao", value: conta.token, url: SITE, httpOnly: true }]);
}

/** Id da categoria de uma modalidade do Festival. */
export async function categoriaDoFestival(request: APIRequestContext, modalidade: string, categoria: string): Promise<string> {
  const r = await request.get(`${API}/eventos/festival-de-verao-2027/modalidades/${modalidade}`);
  expect(r.ok()).toBe(true);
  const m = (await r.json()) as { categorias: { id: string; slug: string }[] };
  const c = m.categorias.find((x) => x.slug === categoria);
  if (!c) throw new Error(`Categoria ${categoria} não encontrada em ${modalidade}.`);
  return c.id;
}

/** Cancela as inscrições ativas da conta, para devolver as vagas (os testes não apagam nada do banco). */
export async function cancelarTudo(request: APIRequestContext, conta: ContaTeste): Promise<void> {
  const headers = { Authorization: `Bearer ${conta.token}` };
  const r = await request.get(`${API}/inscricoes/minhas`, { headers });
  if (!r.ok()) return;
  const lista = (await r.json()) as { id: string; status: string; souResponsavel: boolean }[];
  for (const i of lista) {
    if (i.souResponsavel && i.status !== "cancelada" && i.status !== "recusada") {
      await request.post(`${API}/inscricoes/${i.id}/cancelar`, { headers, data: {} });
    }
  }
}
