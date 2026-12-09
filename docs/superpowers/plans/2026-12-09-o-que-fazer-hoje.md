# "O que fazer hoje" — plano

Spec: `docs/superpowers/specs/2026-12-09-o-que-fazer-hoje-design.md`. Branch `feat/o-que-fazer-hoje`.

1. **Back (TDD):** teste em `admin-painel.service.spec.ts` para `filaVencendo`, `prazosVencendo` e
   `categoriasQuaseLotadas`; função exportada `quaseLotada(vagas, ocupadas)`; ampliar o `select` de
   `obterPendenciasPorEvento`. Tipo novo em `packages/shared-types/src/painel-festival.ts`.
2. **Front (TDD):** `src/lib/hoje.test.ts` e `src/lib/hoje.ts` com `tarefasDoDia`.
3. **Tela:** seção "O que fazer hoje" em `app/admin/(painel)/page.tsx` (componente `components/admin/TarefasDoDia.tsx`).
4. **E2e:** `e2e/painel-hoje.spec.ts`.
5. **Docs:** `CLAUDE.md` (endpoint) e `docs/operacao.md`.
6. Build, testes, lint, e2e completo; commits, push e PR sem merge.
