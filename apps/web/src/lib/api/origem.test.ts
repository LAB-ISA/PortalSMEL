import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
let cabecalhos = new Headers();
vi.mock("next/headers", () => ({ headers: async () => cabecalhos }));

import { origemDoSite } from "./origem";

describe("origemDoSite", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    cabecalhos = new Headers();
  });

  it("usa SITE_URL quando definido, sem a barra do fim", async () => {
    vi.stubEnv("SITE_URL", "https://esporte.saquarema.rj.gov.br/");
    cabecalhos = new Headers({ "x-forwarded-host": "golpe.example.com" });
    await expect(origemDoSite()).resolves.toBe("https://esporte.saquarema.rj.gov.br");
  });

  it("em produção sem SITE_URL não confia no cabeçalho do pedido (pode ser forjado)", async () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    cabecalhos = new Headers({ "x-forwarded-host": "golpe.example.com", host: "golpe.example.com" });
    await expect(origemDoSite()).rejects.toThrow(/SITE_URL/);
  });

  it("em desenvolvimento sem SITE_URL usa o host do pedido", async () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("NODE_ENV", "development");
    cabecalhos = new Headers({ host: "localhost:3000" });
    await expect(origemDoSite()).resolves.toBe("http://localhost:3000");
  });
});
