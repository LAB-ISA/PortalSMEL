import { describe, expect, it } from "vitest";
import { nomeJpeg, planoDeReducao, podeSerFoto } from "./foto-documento";

const MB = 1024 * 1024;

describe("podeSerFoto", () => {
  it("só imagens que o navegador desenha; PDF e SVG ficam como estão", () => {
    expect(podeSerFoto("image/jpeg")).toBe(true);
    expect(podeSerFoto("image/heic")).toBe(true);
    expect(podeSerFoto("application/pdf")).toBe(false);
    expect(podeSerFoto("image/svg+xml")).toBe(false);
    expect(podeSerFoto("")).toBe(false);
  });
});

describe("planoDeReducao", () => {
  it("foto leve e pequena em formato aceito vai como está", () => {
    expect(planoDeReducao({ type: "image/jpeg", size: 800 * 1024 }, { largura: 1600, altura: 1200 })).toBeNull();
  });

  it("foto grande reduz para 2000 px no lado maior, mantendo a proporção", () => {
    expect(planoDeReducao({ type: "image/jpeg", size: 4 * MB }, { largura: 4000, altura: 3000 })).toEqual({ largura: 2000, altura: 1500 });
    expect(planoDeReducao({ type: "image/png", size: 500 * 1024 }, { largura: 1000, altura: 3000 })).toEqual({ largura: 667, altura: 2000 });
  });

  it("arquivo pesado mas já pequeno em pixels só troca para JPEG, sem aumentar", () => {
    expect(planoDeReducao({ type: "image/png", size: 3 * MB }, { largura: 1200, altura: 900 })).toEqual({ largura: 1200, altura: 900 });
  });

  it("formato que a API não aceita (HEIC) vira JPEG mesmo leve", () => {
    expect(planoDeReducao({ type: "image/heic", size: 300 * 1024 }, { largura: 1000, altura: 800 })).toEqual({ largura: 1000, altura: 800 });
  });
});

describe("nomeJpeg", () => {
  it("troca a extensão", () => {
    expect(nomeJpeg("IMG_1234.HEIC")).toBe("IMG_1234.jpg");
    expect(nomeJpeg("foto")).toBe("foto.jpg");
  });
});
