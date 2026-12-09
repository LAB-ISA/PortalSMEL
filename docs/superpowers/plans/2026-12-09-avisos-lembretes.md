# Plano: avisos, lembretes e fila de e-mail (bloco 3)

Spec: `docs/superpowers/specs/2026-12-09-avisos-lembretes-design.md`. Branch `feat/avisos-lembretes`.

1. **Banco.** Mudança no schema e a migration `20261215120000_avisos_lembretes_fila_email`. Rodar
   `pnpm --filter festival-verao-back db:generate`.
2. **Fila de e-mail.** Primeiro os testes de `FilaEmailService` e de `MailService.avisar` enfileirando, depois o código.
   Cron a cada 5 min.
3. **Avisos.** Primeiro os testes de `AvisosService` (destinatários, permissões, prévia e histórico). Depois o
   controller `admin/avisos`, os DTOs e os tipos `AvisoInscritosAdmin` no shared-types.
4. **Lembrete.** Primeiro os testes de `LembreteProvaService`, depois o código e o cron.
5. **`lib/agenda.ts`.** Primeiro os testes Vitest, depois o código. Em seguida:
   - Route Handler `/agenda/[evento]/[modalidade]`.
   - `AdicionarAgenda` no detalhe da inscrição e no calendário.
6. **Tela de avisos.** Ação `enviarAviso` (testes primeiro), página, componente e item no menu.
7. **E2e** `e2e/avisos.spec.ts`.
8. **Docs.** Atualizar `CLAUDE.md`, `docs/operacao.md` (avisos, lembrete e fila) e `deploy/README.md` (SMTP, SPF,
   DKIM, DMARC).
9. **Verificação.** Rodar `pnpm build && pnpm test && pnpm lint`, o Vitest e o e2e. Depois commits, push e PR sem merge.
