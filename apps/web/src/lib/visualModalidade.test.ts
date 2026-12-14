import { existsSync } from "node:fs";
import { join } from "node:path";
import { PICTOGRAMAS } from "@festival-de-verao/shared-types";
import { describe, expect, test } from "vitest";
import { fotoModalidade, pictogramaModalidade, pictogramasEsporte } from "./visualModalidade";

describe("pictogramas das modalidades", () => {
  test("cada pictograma do contrato tem desenho próprio, e o arquivo existe", () => {
    expect(pictogramasEsporte.map((p) => p.id).sort()).toEqual([...PICTOGRAMAS].sort());
    const arquivos = pictogramasEsporte.map((p) => p.src);
    expect(new Set(arquivos).size).toBe(arquivos.length);
    for (const src of arquivos) expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
  });

  test("altinha, bodyboard, skimboard, SUP, canoa e canoagem não caem mais no ícone genérico", () => {
    for (const id of ["altinha", "bodyboard", "skimboard", "sup", "canoa-oc6", "canoagem-de-velocidade"] as const) {
      expect(pictogramaModalidade({ pictograma: id })).toMatch(/^\/icones\/modalidades\/.+\.svg$/);
    }
  });
});

describe("foto de capa da modalidade", () => {
  test("a foto enviada pelo painel vale mais que a do código; sem nenhuma, não há foto", () => {
    expect(fotoModalidade({ slug: "surf", imagem: "/arquivos/publicos/a.webp" })).toEqual({ src: "/arquivos/publicos/a.webp" });
    expect(fotoModalidade({ slug: "surf", imagem: null })?.src).toBe("/fotos/festival/surf.webp");
    expect(fotoModalidade({ slug: "surf" })?.src).toBe("/fotos/festival/surf.webp");
    expect(fotoModalidade({ slug: "beachboxing", imagem: null })).toBeUndefined();
  });
});
