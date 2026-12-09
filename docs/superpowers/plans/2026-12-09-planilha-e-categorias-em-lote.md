# Planilha do evento e categorias em lote: plano

Spec: `docs/superpowers/specs/2026-12-09-planilha-e-categorias-em-lote-design.md`. Branch `feat/planilha-e-categorias-em-lote`.

1. **Back, item 20 (TDD):** teste de `exportarEventoCsv` em `admin-painel.service.spec.ts`. Extrair as linhas
   comuns, criar a rota `GET admin/eventos/:slug/exportar`.
2. **Back, item 18 (TDD):** teste de `criarCategoriasEmLote` em `modalidades.service.spec.ts`. Criar
   `CreateCategoriasLoteDto` e a rota `POST modalidades/:id/categorias/lote`.
3. **Front (TDD):**
   - `src/lib/categorias-lote.ts` com o teste e a action `criarCategorias` com o teste;
   - Route Handler da planilha;
   - mudanças em `Exportacoes` e `EditorCategorias`.
4. **E2e:** `e2e/categorias-lote.spec.ts`.
5. **Docs e verificação:** `CLAUDE.md` e `docs/operacao.md`. Depois build, testes, lint e e2e; commits, push e PR sem
   merge.
