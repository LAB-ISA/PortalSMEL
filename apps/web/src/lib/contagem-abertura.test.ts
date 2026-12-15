import { describe, expect, it } from "vitest";
import { msAteAbrir } from "./contagem-abertura";

describe("msAteAbrir", () => {
  const abre = "2026-12-20T12:00:00.000Z";
  const t = (iso: string) => new Date(iso).getTime();

  it("falta 1 hora: agenda para daqui a 1 hora", () => {
    expect(msAteAbrir(abre, t("2026-12-20T11:00:00.000Z"))).toBe(3_600_000);
  });

  it("já abriu: nada a agendar", () => {
    expect(msAteAbrir(abre, t("2026-12-20T12:00:00.000Z"))).toBeNull();
  });

  it("falta mais de 24 horas: só mostra o texto, sem agendar", () => {
    expect(msAteAbrir(abre, t("2026-12-19T11:00:00.000Z"))).toBeNull();
  });
});
