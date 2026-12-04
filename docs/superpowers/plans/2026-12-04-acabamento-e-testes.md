# Acabamento visual, fotos no admin e testes — plano

**Spec:** `docs/superpowers/specs/2026-12-04-acabamento-e-testes-design.md`

## Tarefas (um commit por tarefa)

1. **Funções puras (TDD, Vitest)**
   - `src/lib/fotos.ts`: `validarFoto(arquivo: { type: string; size: number }): string | undefined` (mensagem de erro
     ou nada) e `validarDescricaoFoto(texto: string): string | undefined`. Tipos aceitos `image/jpeg`, `image/png`,
     `image/webp`; limite `5 * 1024 * 1024`; descrição obrigatória após trim, máximo 160.
   - `src/lib/portal.ts`: `normalizarBusca(texto)`, `buscarNoticias(noticias, termo)`,
     `locaisDosProjetos(projetos)` (ordenados, sem repetir) e
     `filtrarProjetos(projetos, { termo, local, soAbertas })`.
2. **Busca e filtros**: `components/site/portal/BuscaNoticias.tsx` e `components/site/portal/FiltroProjetos.tsx`
   (clientes), usados em `/noticias` e `/projetos`; estado vazio com caminho para limpar.
3. **Carregando, erro e 404**: `app/(site)/loading.tsx`, `error.tsx`, `not-found.tsx`; `app/admin/(painel)/loading.tsx`,
   `error.tsx`; `app/not-found.tsx` global.
4. **Festival nas páginas internas**: topo do Festival reaproveitável (`TopoFestival`) usado na modalidade e na
   inscrição quando o evento é o Festival, dentro de `.tema-festival`.
5. **Fotos no admin**: `app/admin/(painel)/fotos/page.tsx` + `components/admin/GestaoFotos.tsx`; item na barra lateral.
6. **Playwright + axe**: `playwright.config.ts` (webServer `next start -p 3200`), `e2e/*.spec.ts`, script
   `test:e2e`; `.gitignore` com `test-results/`, `playwright-report/`; `pnpm audit`.
7. **Docs**: `CLAUDE.md` (testes e rotas) e `docs/roadmap.md`.

Verificação final: `pnpm build && pnpm test && pnpm lint`, Vitest do front e `pnpm --filter frontend test:e2e`.
