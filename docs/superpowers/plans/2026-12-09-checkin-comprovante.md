# Plano: check-in e comprovante (bloco 2)

Spec: `docs/superpowers/specs/2026-12-09-checkin-comprovante-design.md`. Branch `feat/checkin-comprovante`.

1. **Back.** Primeiro o teste Jest, que espera `cpf` nos integrantes de `listarInscricoesAdmin`. Depois o select e o
   mapeamento no `admin-painel.service.ts`, e `cpf: string | null` no `IntegrantePainelItem` do shared-types.
2. **`lib/checkin.ts`.** Primeiro os testes Vitest, depois:
   - `filtrarCheckin(lista, busca)`
   - `categoriasDoCheckin(lista)`, que devolve `{ id, nome, modalidade, total, presentes }[]`
   - `urlCheckin(origem, eventoSlug, protocolo)`
3. **Página de check-in e item no menu.** O componente cliente `CheckIn` usa `atualizarPresencaAdmin`.
4. **Súmula.** `app/admin/(impressao)/sumula/[evento]/page.tsx`, com `exigirAdmin`.
5. **Comprovante.**
   - Adicionar o pacote `qrcode` e rodar `npm audit`.
   - Criar `app/(impressao)/minha-conta/inscricoes/[id]/comprovante/page.tsx` e `lib/origem.ts`.
   - Pôr o link no detalhe da inscrição.
   - Pôr `SITE_URL` no `.env.example` do front.
6. **E2e** `e2e/checkin.spec.ts`, mais o helper de inscrição confirmada em `e2e/contas.ts`.
7. **Docs.** Atualizar `CLAUDE.md` e `docs/operacao.md` (check-in e súmula).
8. **Verificação.** Rodar `pnpm build && pnpm test && pnpm lint`, o Vitest e o e2e. Depois commits, push e PR sem merge.
