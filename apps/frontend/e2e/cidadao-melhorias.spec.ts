import AxeBuilder from "@axe-core/playwright";
import { randomBytes } from "node:crypto";
import { deflateSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import { API, cancelarTudo, categoriaDoFestival, criarContaConfirmada, entrarComo, type ContaTeste } from "./contas";
import { SEM_SESSAO } from "./sessoes";

const EVENTO = "festival-de-verao-2027";
const SURF = `/eventos/${EVENTO}/surf`;

async function semProblemasDeAcessibilidade(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

/** PNG de ruído (não comprime): pesado e maior que 2000 px, para a redução no navegador entrar em ação. */
function pngGrande(largura = 2400, altura = 1000): Buffer {
  const crc = (dados: Buffer) => {
    let c = ~0;
    for (const b of dados) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const bloco = (tipo: string, dados: Buffer) => {
    const t = Buffer.from(tipo);
    const tam = Buffer.alloc(4);
    tam.writeUInt32BE(dados.length);
    const soma = Buffer.alloc(4);
    soma.writeUInt32BE(crc(Buffer.concat([t, dados])));
    return Buffer.concat([tam, t, dados, soma]);
  };
  const cab = Buffer.alloc(13);
  cab.writeUInt32BE(largura, 0);
  cab.writeUInt32BE(altura, 4);
  cab[8] = 8; // 8 bits
  cab[9] = 2; // RGB
  const linhas = Buffer.alloc((largura * 3 + 1) * altura);
  const ruido = randomBytes(largura * 3);
  for (let y = 0; y < altura; y++) ruido.copy(linhas, y * (largura * 3 + 1) + 1, (y * 7) % 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco("IHDR", cab), bloco("IDAT", deflateSync(linhas, { level: 0 })), bloco("IEND", Buffer.alloc(0))]);
}

test.describe("sem login", () => {
  test.use({ storageState: SEM_SESSAO });

  test("a modalidade mostra todas as categorias e convida a entrar para ver as da idade", async ({ page }) => {
    await page.goto(SURF);
    await expect(page.getByText("para ver em destaque as categorias da sua idade")).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: "Masculino Open" })).toBeVisible();
    await expect(page.getByText("Serve para:")).toHaveCount(0);
  });

  test("prévia ao compartilhar, robots.txt e sitemap.xml", async ({ page, request }) => {
    await page.goto(`/eventos/${EVENTO}`);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /^https?:\/\/.+/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Festival de Verão/);
    await page.goto(SURF);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", /\/eventos\/festival-de-verao-2027\/surf$/);

    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toContain("Disallow: /minha-conta");
    expect(robots).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain(`/eventos/${EVENTO}/surf</loc>`);
    expect(sitemap).not.toContain("/admin");
  });
});

test.describe("com a conta", () => {
  // Grava no banco: só no computador.
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "computador", "Grava no banco; roda uma vez só.");
  });
  test.use({ storageState: SEM_SESSAO });

  let conta: ContaTeste | null = null;
  test.afterEach(async ({ request }) => {
    if (conta) await cancelarTudo(request, conta);
    conta = null;
  });

  test("categorias em destaque, pendência com prazo na Minha conta e foto reduzida no envio", async ({ page, context, request }) => {
    conta = await criarContaConfirmada(request, "Bruna Teste");
    const headers = { Authorization: `Bearer ${conta.token}` };
    const perfil = await request.patch(`${API}/users/me`, { headers, data: { genero: "FEMININO" } });
    expect(perfil.ok(), await perfil.text()).toBe(true);
    await entrarComo(context, conta);
    const primeiroNome = conta.nome.split(" ")[0];

    // Item 6: nascida em 1995, feminino: Open, Master e Longboard femininos em destaque (mais a categoria livre do seed
    // de exemplo); as masculinas e as de base ficam escondidas.
    await page.goto(SURF);
    const destaque = page.locator("article").filter({ hasText: `Serve para: ${primeiroNome}` });
    await expect.poll(async () => (await destaque.locator("h3").allTextContents()).sort()).toEqual(
      ["Exemplo: lista de espera", "Feminino Longboard", "Feminino Master", "Feminino Open"],
    );
    await expect(page.getByRole("heading", { level: 3, name: "Masculino Open" })).toBeHidden();
    await page.getByText("Ver as outras categorias (7)").click();
    await expect(page.getByRole("heading", { level: 3, name: "Masculino Open" })).toBeVisible();
    await semProblemasDeAcessibilidade(page);

    // Item 7: inscrição sem documentos vira pendência com prazo e botão "Enviar agora".
    const categoriaId = await categoriaDoFestival(request, "surf", "surf-feminino-open");
    const criada = await request.post(`${API}/inscricoes`, {
      headers,
      data: { categoriaId, responsavelCompete: true, aceiteRegulamento: true, aceiteTermo: true, aceiteImagem: false, integrantes: [] },
    });
    expect(criada.ok(), await criada.text()).toBe(true);
    const { id, protocolo } = (await criada.json()) as { id: string; protocolo: string };

    await page.goto("/minha-conta");
    const pendencias = page.getByRole("region", { name: /pendênci/ });
    const linha = pendencias.getByRole("listitem").filter({ hasText: `da inscrição ${protocolo}` }).first();
    await expect(linha).toContainText("Falta enviar o documento");
    await expect(linha).toContainText(/faltam \d+ dias/);
    await semProblemasDeAcessibilidade(page);
    await linha.getByRole("link", { name: "Enviar agora" }).click();
    await expect(page).toHaveURL(new RegExp(`/minha-conta/inscricoes/${id}#titulo-equipe$`));

    // Item 11: foto pesada (PNG 2400 px) chega à API reduzida, em JPEG.
    const campos = page.getByLabel(/^Arquivo de /);
    await expect(campos.first()).toBeVisible();
    const antes = await campos.count();
    const campo = campos.first();
    await campo.setInputFiles({ name: "documento.png", mimeType: "image/png", buffer: pngGrande() });
    await campo.locator("xpath=ancestor::form").getByRole("button", { name: "Enviar" }).click();
    // Enviado, o documento sai da lista de envio.
    await expect(campos).toHaveCount(antes - 1);

    const detalhe = (await (await request.get(`${API}/inscricoes/minhas/${id}`, { headers })).json()) as {
      integrantes: { documentos: { documentoId?: string; status: string }[] }[];
    };
    const enviado = detalhe.integrantes[0].documentos.find((d) => d.documentoId);
    expect(enviado?.status).toBe("em_analise");
    const arquivo = await request.get(`${API}/users/me/documentos/${enviado!.documentoId}/arquivo`, { headers });
    expect(arquivo.ok()).toBe(true);
    expect(arquivo.headers()["content-type"]).toContain("image/jpeg");
    expect((await arquivo.body()).length).toBeLessThan(2400 * 1000 * 3);
  });
});
