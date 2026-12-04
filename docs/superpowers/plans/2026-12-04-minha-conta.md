# Minha conta: plano

**Spec:** `docs/superpowers/specs/2026-12-04-minha-conta-design.md`

1. `src/lib/conta.ts` (TDD): `mascararCpf(cpf)`, `validarDadosPessoais({ nome, email, telefone, cidade })` →
   `Partial<Record<campo, string>>` (nome com 2+ palavras; e-mail válido; telefone com 10 ou 11 dígitos; cidade
   obrigatória).
2. `components/site/conta/MenuConta.tsx` no `Cabecalho` (substitui o link atual).
3. Grupo `app/(site)/minha-conta/(abas)/` com `layout.tsx` (topo do perfil + `AbasConta`), `page.tsx` (visão geral),
   `inscricoes/page.tsx` (lista movida), `documentos/page.tsx` (movida), `dados/page.tsx` + `FormularioDados.tsx`.
4. e2e: menu da conta, abas, edição de dados com erro e sucesso; acessibilidade em `/minha-conta/dados`.
5. `CLAUDE.md` (rotas).
