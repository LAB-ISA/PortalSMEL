import { describe, expect, test } from "vitest";
import { problemaDaFoto, resumoEnvio, textoProgresso } from "./envio-galeria";

describe("envio da galeria", () => {
  test("textoProgresso", () => {
    expect(textoProgresso(3, 12)).toBe("Enviando 3 de 12…");
  });

  test("resumoEnvio com uma falha diz qual foi e por quê", () => {
    const ok = Array.from({ length: 11 }, (_, i) => ({ nome: `f${i}.jpg`, ok: true as const }));
    expect(resumoEnvio([...ok, { nome: "praia.jpg", erro: "A foto passa de 5 MB." }])).toBe(
      "11 fotos enviadas. 1 não foi: praia.jpg (A foto passa de 5 MB.)",
    );
  });

  test("resumoEnvio com várias falhas", () => {
    expect(
      resumoEnvio([
        { nome: "a.jpg", erro: "X" },
        { nome: "b.jpg", erro: "Y" },
      ]),
    ).toBe("Nenhuma foto enviada. 2 não foram: a.jpg (X); b.jpg (Y)");
  });

  test("resumoEnvio só com sucesso, no singular e no plural", () => {
    expect(resumoEnvio(Array.from({ length: 12 }, (_, i) => ({ nome: `${i}`, ok: true as const })))).toBe("12 fotos enviadas.");
    expect(resumoEnvio([{ nome: "a", ok: true }])).toBe("1 foto enviada.");
  });
});

describe("foto antes de enviar", () => {
  const MB = 1024 * 1024;
  test("aceita foto de até 5 MB", () => {
    expect(problemaDaFoto({ size: 5 * MB })).toBeNull();
  });
  test("acima de 5 MB (a redução não conseguiu diminuir) explica em português, sem mandar", () => {
    expect(problemaDaFoto({ size: 5 * MB + 1 })).toBe("passa de 5 MB mesmo depois de reduzida; use uma foto menor.");
    expect(problemaDaFoto({ size: 40 * MB })).toBe("passa de 5 MB mesmo depois de reduzida; use uma foto menor.");
  });
});
