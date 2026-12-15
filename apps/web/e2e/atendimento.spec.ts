import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { API, criarContaConfirmada, ipDeTeste } from "./contas";
import { SESSAO_ADMIN } from "./sessoes";

// A administração acha uma conta pelo e-mail, desbloqueia o login e exclui a conta a pedido. Grava no banco (conta
// nova a cada execução): só no computador.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
});
test.use({ storageState: SESSAO_ADMIN });

test("atendimento: desbloqueia o login e exclui a conta a pedido", async ({ page, request }) => {
  const conta = await criarContaConfirmada(request, "Pessoa Atendimento");
  // Ataque espalhado: 50 senhas erradas seguidas, de 10 IPs (5 de cada, o limite por IP), bloqueiam a conta inteira.
  const headers = { "X-Forwarded-For": ipDeTeste() };
  for (let ip = 0; ip < 10; ip++) {
    const deOutroIp = ip === 0 ? headers : { "X-Forwarded-For": ipDeTeste() };
    for (let i = 0; i < 5; i++) {
      await request.post(`${API}/auth/login`, { headers: deOutroIp, data: { email: conta.email, senha: "senha-errada-123" } });
    }
  }

  await page.goto(`/admin/atendimento?busca=${encodeURIComponent(conta.email)}`);
  const cartao = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: conta.nome }) });
  await expect(cartao).toBeVisible();
  await expect(cartao.getByText(/Login bloqueado até/)).toBeVisible();
  await expect(cartao.getByText(`***.${conta.cpf.slice(3, 6)}.${conta.cpf.slice(6, 9)}-**`)).toBeVisible();

  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

  await cartao.getByRole("button", { name: "Desbloquear login" }).click();
  await expect(cartao.getByRole("status").filter({ hasText: "Login desbloqueado" })).toBeVisible();
  const login = await request.post(`${API}/auth/login`, { headers, data: { email: conta.email, senha: "segredo123" } });
  expect(login.ok(), await login.text()).toBe(true);

  await cartao.getByRole("button", { name: "Excluir conta a pedido" }).click();
  await cartao.getByLabel(/Digite EXCLUIR/).fill("sim");
  await cartao.getByRole("button", { name: `Excluir a conta de ${conta.nome}` }).click();
  await expect(cartao.getByText("Digite EXCLUIR para confirmar.")).toBeVisible();
  await cartao.getByLabel(/Digite EXCLUIR/).fill("EXCLUIR");
  await cartao.getByRole("button", { name: `Excluir a conta de ${conta.nome}` }).click();
  await expect(page.getByText("Nenhuma conta encontrada")).toBeVisible();

  const depois = await request.post(`${API}/auth/login`, { headers, data: { email: conta.email, senha: "segredo123" } });
  expect(depois.ok()).toBe(false);
});
