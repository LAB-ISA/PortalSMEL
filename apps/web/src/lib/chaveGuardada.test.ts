import type { ChaveamentoAdmin } from "@festival-de-verao/shared-types";
import { describe, expect, test } from "vitest";
import { chaveMaisNova, guardarChave } from "./chaveGuardada";

const chave = (categoriaId: string, versao: number) => ({ categoriaId, registros: { "m0-0": { versao } } }) as unknown as ChaveamentoAdmin;
const armazem = () => {
  const dados = new Map<string, string>();
  return { getItem: (k: string) => dados.get(k) ?? null, setItem: (k: string, v: string) => void dados.set(k, v) };
};

describe("chave guardada", () => {
  test("devolve a guardada quando ela viu a partida mais adiante", () => {
    const a = armazem();
    guardarChave(chave("c1", 5), a);
    expect(chaveMaisNova(chave("c1", 2), "m0-0", a).registros?.["m0-0"]?.versao).toBe(5);
  });

  test("a da página vale quando é igual ou mais nova, ou quando não há nada guardado", () => {
    const a = armazem();
    expect(chaveMaisNova(chave("c1", 2), "m0-0", a).registros?.["m0-0"]?.versao).toBe(2);
    guardarChave(chave("c1", 2), a);
    expect(chaveMaisNova(chave("c1", 2), "m0-0", a).registros?.["m0-0"]?.versao).toBe(2);
    guardarChave(chave("c1", 1), a);
    expect(chaveMaisNova(chave("c1", 4), "m0-0", a).registros?.["m0-0"]?.versao).toBe(4);
  });

  test("guarda só as últimas categorias e ignora armazenamento quebrado", () => {
    const a = armazem();
    for (let i = 0; i < 20; i++) guardarChave(chave(`c${i}`, 9), a, i);
    expect(chaveMaisNova(chave("c0", 0), "m0-0", a).registros?.["m0-0"]?.versao).toBe(0);
    expect(chaveMaisNova(chave("c19", 0), "m0-0", a).registros?.["m0-0"]?.versao).toBe(9);
    a.setItem("smel-chaves-v1", "{x");
    expect(chaveMaisNova(chave("c19", 3), "m0-0", a).registros?.["m0-0"]?.versao).toBe(3);
    expect(() => guardarChave(chave("c1", 1), { getItem: () => null, setItem: () => { throw new Error("cheio"); } })).not.toThrow();
  });
});
