# Plano: inscrição no balcão (bloco 4)

Spec: `docs/superpowers/specs/2026-12-09-inscricao-balcao-design.md`. Branch `feat/inscricao-balcao`.

1. **`MailService`.** Primeiro o teste que espera que `.invalid` não seja enviado nem enfileirado, depois o código.
2. **`BalcaoService` e DTOs.** Primeiro os testes Jest, depois o service e os DTOs. Em seguida o `BalcaoController`
   em `admin/balcao` e os tipos `PessoaBalcao` no shared-types.
3. **`lib/balcao.ts`.** Primeiro os testes Vitest, depois o código.
4. **Ações** `app/admin/(painel)/acoes-balcao.ts`: buscar e criar a pessoa, inscrever e enviar o documento. Testes primeiro.
5. **Página e componente** `InscricaoBalcao`, mais o item no menu.
6. **E2e** `e2e/balcao.spec.ts`.
7. **Docs.** Atualizar `CLAUDE.md` e `docs/operacao.md`.
8. **Verificação.** Rodar build, testes, lint e e2e. Depois commits, push e PR sem merge.
