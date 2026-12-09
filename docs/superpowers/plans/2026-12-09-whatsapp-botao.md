# Avisos por WhatsApp (por botão) — plano

Spec: `docs/superpowers/specs/2026-12-09-whatsapp-botao-design.md`.

- [x] `src/lib/whatsapp.ts` com testes (`whatsapp.test.ts`): números, links e mensagens.
- [x] `BotaoWhatsapp` e uso na lista de espera (convocadas) e na gaveta da inscrição.
- [x] E2E `e2e/whatsapp.spec.ts`: sem telefone não há botão; com celular válido o link aponta para `wa.me` com número e protocolo; axe.
- [x] `docs/operacao.md` (WhatsApp por botão) e CLAUDE.md.
