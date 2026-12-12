import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, type APIRequestContext, type BrowserContext } from "@playwright/test";
import { gerarCpf } from "./sessoes";

/** Mesma API e mesmo arquivo de e-mails de scripts/e2e-api.mjs (ARQUIVO_EMAILS_E2E). */
export const API = "http://localhost:3334/api";
const ARQUIVO_EMAILS = path.resolve(__dirname, "../../api/storage-e2e/emails.jsonl");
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

/**
 * Código de 6 dígitos do e-mail mais recente "Seu código para entrar no painel" para `para`. A API manda o e-mail antes
 * de responder ao login, então ele já está no arquivo quando a tela do código abre.
 */
export async function codigoDoEmail(para: string): Promise<string> {
  let codigo = "";
  await expect
    .poll(
      () => {
        const e = emailsPara(para)
          .reverse()
          .find((x) => x.subject === "Seu código para entrar no painel");
        // Ancorado no texto fixo: o "Olá, {nome}" vem antes e o nome pode ter números.
        codigo = e?.text.match(/entrar no painel: (\d{6})\./)?.[1] ?? "";
        return codigo !== "";
      },
      { message: `e-mail com o código do painel para ${para}`, timeout: 10_000 },
    )
    .toBe(true);
  return codigo;
}

export interface ContaTeste {
  nome: string;
  email: string;
  cpf: string;
  token: string;
}

/** IP de mentira (faixa privada) para a API contar os limites por pessoa, como faz atrás do nginx (TRUST_PROXY). */
export function ipDeTeste(): string {
  const n = () => Math.floor(Math.random() * 254) + 1;
  return `10.${n()}.${n()}.${n()}`;
}

/** Conta nova e já confirmada (pelo link do e-mail capturado). Única a cada execução: os testes podem rodar juntos. */
export async function criarContaConfirmada(request: APIRequestContext, nome = "Ana Teste"): Promise<ContaTeste> {
  const sufixo = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const conta = { nome: `${nome} ${sufixo.slice(-4)}`, email: `e2e.${sufixo}@teste.exemplo`, cpf: gerarCpf() };
  // Cadastro e confirmação têm limite por IP; cada conta "vem" de um IP, como pessoas diferentes.
  const headers = { "X-Forwarded-For": ipDeTeste() };
  const cadastro = await request.post(`${API}/users/cadastro`, {
    headers,
    data: { nomeCompleto: conta.nome, email: conta.email, cpf: conta.cpf, dataNascimento: "1995-04-10", senha: "segredo123", aceiteTermos: true },
  });
  expect(cadastro.ok(), await cadastro.text()).toBe(true);
  const link = await linkDoEmail(conta.email, /confirmar-email\?token=/);
  const token = new URL(link, SITE).searchParams.get("token");
  const confirmado = await request.post(`${API}/users/confirmar-email`, { headers, data: { token } });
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

/** Inscreve a conta numa categoria do Festival e envia os documentos pedidos (PDF mínimo), que ficam em análise. */
export async function inscricaoComDocumentos(
  request: APIRequestContext,
  conta: ContaTeste,
  modalidade: string,
  categoria: string,
): Promise<{ id: string; protocolo: string }> {
  const headers = { Authorization: `Bearer ${conta.token}` };
  const categoriaId = await categoriaDoFestival(request, modalidade, categoria);
  const criada = await request.post(`${API}/inscricoes`, {
    headers,
    data: { categoriaId, responsavelCompete: true, camiseta: "M", aceiteRegulamento: true, aceiteTermo: true, aceiteImagem: false, integrantes: [] },
  });
  expect(criada.ok(), await criada.text()).toBe(true);
  const { id, protocolo } = (await criada.json()) as { id: string; protocolo: string };

  const detalhe = (await (await request.get(`${API}/inscricoes/minhas/${id}`, { headers })).json()) as {
    integrantes: { id: string; documentos: { tipoSlug: string }[] }[];
  };
  for (const g of detalhe.integrantes) {
    for (const d of g.documentos) {
      const envio = await request.put(`${API}/inscricoes/${id}/integrantes/${g.id}/documentos/${d.tipoSlug}`, {
        headers,
        multipart: { arquivo: { name: `${d.tipoSlug}.pdf`, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") } },
      });
      expect(envio.ok(), await envio.text()).toBe(true);
    }
  }
  return { id, protocolo };
}

/**
 * Inscrição confirmada de verdade: inscreve a conta, envia os documentos pedidos (PDF mínimo) e a organização aprova
 * todos pela API, o que confirma a vaga. Devolve o id e o protocolo.
 */
export async function inscricaoConfirmada(
  request: APIRequestContext,
  conta: ContaTeste,
  tokenAdmin: string,
  modalidade: string,
  categoria: string,
): Promise<{ id: string; protocolo: string }> {
  const headers = { Authorization: `Bearer ${conta.token}` };
  const { id, protocolo } = await inscricaoComDocumentos(request, conta, modalidade, categoria);

  const admin = { Authorization: `Bearer ${tokenAdmin}` };
  const docs = (await (await request.get(`${API}/admin/documentos-pessoa`, { headers: admin })).json()) as { id: string; atleta: string; status: string }[];
  for (const d of docs.filter((x) => x.atleta === conta.nome && x.status === "EM_ANALISE")) {
    const r = await request.patch(`${API}/admin/documentos-pessoa/${d.id}/avaliar`, { headers: admin, data: { status: "APROVADO" } });
    expect(r.ok(), await r.text()).toBe(true);
  }
  await expect
    .poll(async () => ((await (await request.get(`${API}/inscricoes/minhas/${id}`, { headers })).json()) as { status: string }).status)
    .toBe("confirmada");
  return { id, protocolo };
}
