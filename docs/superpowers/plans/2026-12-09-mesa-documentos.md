# Mesa de documentos mais rápida: plano

**Spec:** `docs/superpowers/specs/2026-12-09-mesa-documentos-design.md`

1. **API (`admin-documentos.service.ts`)**
   - Teste no `admin-documentos.service.spec.ts` esperando `areas`: `['Surf']` na mesa do evento,
     `['Festival de Verão 2027 · Surf', 'Escolinha de Vôlei']` na geral, e no retorno de `avaliar`.
   - `carregarContexto` passa a selecionar `modalidade.evento.nome` e a montar `areasPorChave` e `area` por escopo.
   - `serializar` devolve `areas`. Tipo em `packages/shared-types/src/painel-festival.ts`.
2. **Funções puras (`apps/frontend/src/lib/mesa-documentos.ts`)**, testes primeiro:
   - `acaoDoAtalho(tecla) → 'aprovar' | 'recusar' | 'proximo' | 'anterior' | 'cancelar' | null`;
   - `areasDosDocumentos(docs)`, `filtrarDocumentos(docs, status, area)`;
   - `vizinho(ids, atual, ±1)` e `aposSair(ids, id)`.
3. **Tela (`components/admin/AnaliseDocumentos.tsx`)**
   - Filtro "Modalidade ou projeto" ao lado das abas.
   - Atalhos com `useEffectEvent` + `keydown` na janela.
   - A recusa vira `<form>`, para o Enter confirmar.
   - Foco no motivo ao abrir a recusa, legenda das teclas, `aria-keyshortcuts` e `aria-current`.
4. **E2e:** `e2e/mesa-documentos.spec.ts`. `inscricaoComDocumentos` é extraída de `inscricaoConfirmada` em
   `e2e/contas.ts`.
5. **Docs:** seção "Mesa de documentos" em `docs/operacao.md`; `CLAUDE.md`.
6. **Verificação:** `pnpm build && pnpm test && pnpm lint` e Playwright completo.
