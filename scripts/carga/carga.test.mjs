import { test } from "node:test";
import assert from "node:assert/strict";
import { bancoDeTesteOk, conferirResultado, contarPorCodigo, estatisticas, lerOpcoes } from "./carga.mjs";

test("banco: aceita só o de teste (_e2e)", () => {
  assert.equal(bancoDeTesteOk("mysql://root:x@127.0.0.1:3306/festival_verao_e2e"), true);
  assert.equal(bancoDeTesteOk("mysql://root:x@127.0.0.1:3306/festival_verao_e2e?connection_limit=20"), true);
  assert.equal(bancoDeTesteOk("mysql://root:x@127.0.0.1:3306/festival_verao"), false);
  assert.equal(bancoDeTesteOk("mysql://root:x@10.0.0.5:3306/festival_verao_e2e_copia"), false);
  assert.equal(bancoDeTesteOk("mysql://root:x@127.0.0.1:3306/"), false);
  assert.equal(bancoDeTesteOk("isso não é url"), false);
  assert.equal(bancoDeTesteOk(undefined), false);
});

test("estatísticas: mediana, p95 e máximo pela posição", () => {
  const tempos = Array.from({ length: 100 }, (_, i) => i + 1); // 1..100
  assert.deepEqual(estatisticas(tempos), { n: 100, mediana: 50, p95: 95, max: 100 });
  assert.deepEqual(estatisticas([30, 10, 20]), { n: 3, mediana: 20, p95: 30, max: 30 });
  assert.deepEqual(estatisticas([]), { n: 0, mediana: 0, p95: 0, max: 0 });
});

test("contagem por código HTTP, com 'falha' para pedido que nem chegou", () => {
  assert.deepEqual(contarPorCodigo([201, 201, 400, null, 500]), { 201: 2, 400: 1, 500: 1, falha: 1 });
});

test("opções: padrão 300 contas e 20 vagas; contas no máximo 500", () => {
  assert.deepEqual(lerOpcoes([]), { contas: 300, vagas: 20 });
  assert.deepEqual(lerOpcoes(["--contas", "500", "--vagas", "5"]), { contas: 500, vagas: 5 });
  assert.throws(() => lerOpcoes(["--contas", "501"]), /entre 1 e 500/);
  assert.throws(() => lerOpcoes(["--vagas", "0"]), /vagas/);
  assert.throws(() => lerOpcoes(["--contas", "abc"]), /entre 1 e 500/);
});

const linha = (userId, status) => ({ userId, status });

test("conferência: tudo certo quando as vagas enchem e o resto vai para a fila", () => {
  const linhas = [
    ...Array.from({ length: 3 }, (_, i) => linha(`u${i}`, "AGUARDANDO_EQUIPE")),
    ...Array.from({ length: 2 }, (_, i) => linha(`f${i}`, "LISTA_ESPERA")),
  ];
  const r = conferirResultado({ vagas: 3, linhas, codigos: [201, 201, 201, 201, 201] });
  assert.ok(r.every((c) => c.ok), JSON.stringify(r));
});

test("conferência: acusa vaga a mais, duplicada, erro 500 e inscrição aceita sem linha no banco", () => {
  const linhas = [
    linha("a", "AGUARDANDO_EQUIPE"),
    linha("a", "AGUARDANDO_EQUIPE"),
    linha("b", "PENDENTE_DOCUMENTOS"),
    linha("c", "LISTA_ESPERA"),
  ];
  const r = conferirResultado({ vagas: 2, linhas, codigos: [201, 201, 201, 201, 201, 500] });
  const falhas = r.filter((c) => !c.ok).map((c) => c.id);
  assert.deepEqual(falhas.sort(), ["duplicadas", "erros-500", "respostas-batem", "vagas-nao-passam"].sort());
});

test("conferência: acusa vaga sobrando quando houve gente para a fila", () => {
  const linhas = [linha("a", "AGUARDANDO_EQUIPE"), linha("b", "LISTA_ESPERA")];
  const r = conferirResultado({ vagas: 2, linhas, codigos: [201, 201] });
  assert.deepEqual(r.filter((c) => !c.ok).map((c) => c.id), ["fila-so-com-vagas-cheias"]);
});
