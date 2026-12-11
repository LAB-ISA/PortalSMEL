import { describe, expect, it } from "vitest";
import { nomeArquivoPublicoValido } from "./arquivos-publicos";

describe("nomeArquivoPublicoValido", () => {
  it("aceita um uuid .webp", () => {
    expect(nomeArquivoPublicoValido("3f2b6c1e-8a4d-4e2f-9b1a-0c5d7e8f9a0b.webp")).toBe(true);
  });

  it.each(["../x.webp", "a/b.webp", "x.png", "", "3f2b6c1e-8a4d-4e2f-9b1a-0c5d7e8f9a0b.webp\n", "..%2Fx.webp"])(
    "recusa %j",
    (nome) => {
      expect(nomeArquivoPublicoValido(nome)).toBe(false);
    },
  );
});
