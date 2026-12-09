# Plano: gestores de modalidade (bloco 1)

Spec: `docs/superpowers/specs/2026-12-09-gestores-modalidade-design.md`.

1. Back: migration `deve_trocar_senha`; `criarGestor`/`atualizarGestor` com senha marcam a flag; `buscarPerfil`,
   estratégia JWT e resposta de login levam `deveTrocarSenha`. Testes primeiro.
2. Back: decorator `@LiberadoSemTrocarSenha()` + checagem no `AdminJwtGuard` (403 `TROCAR_SENHA`). Testes primeiro.
3. Back: `PATCH /admin/auth/senha` com DTO validado; devolve token novo. Testes primeiro.
4. Shared-types: `AdminLogado.deveTrocarSenha`.
5. Front: `/admin/trocar-senha` (fora do grupo do painel), action que grava o cookie novo; `exigirAdmin` redireciona;
   link "Trocar senha" no rodapé do menu.
6. Front: `/admin/gestores` (lista, cadastrar, editar, nova senha, ativar/desativar) + item no menu.
7. Front: na edição da modalidade, formulário "Quem cuida desta modalidade" (só ADMIN).
8. Script de dev: checar e aplicar migrations pendentes, com testes `node --test`.
9. E2e do fluxo completo; CLAUDE.md e docs/operacao.md; build, testes, lint, e2e; commit; PR.
