# Roadmap

## Feito

- Back-end (NestJS + Prisma + MySQL): cadastro e login do representante, recuperação de senha por e-mail, modalidades,
  inscrições com controle automático de vagas, lista de espera, substituição de integrante, cancelamento e
  documentos obrigatórios.
- Front-end: protótipo visual completo do site do participante e do painel da organização, com dados fictícios.
- Monorepo (pnpm + Turborepo) juntando front e back, com Prisma em `apps/backend/prisma`.
- Portal da Secretaria de Esporte e Lazer, fase 1 (redesign do front, ainda com dados de exemplo): identidade da
  Prefeitura, home mista (destaque, inscrições abertas, notícias e atalhos), eventos com o Festival dentro (mantendo a
  identidade própria), projetos e escolinhas, notícias, calendário e resultados. Rotas antigas `/modalidades/...`
  redirecionam para `/eventos/festival-de-verao-2027/...`. Testes do front com Vitest.
  Design: `docs/superpowers/specs/2026-12-03-portal-esporte-lazer-design.md`.

## Próximos passos

Portal (fases seguintes do design):

- Fase 2: inscrição em eventos e matrícula em turmas nas novas rotas.
- Fase 3: perfil com Meus documentos (reaproveitados) e Minhas inscrições com a situação de cada documento.
  **Decidir antes:** crianças das escolinhas ficam como dependentes no perfil do responsável ou têm conta própria?
- Fase 4: painel admin para eventos, projetos e turmas, notícias e resultados.
- Combinar com o back-end o contrato de `apps/frontend/src/lib/tipos.ts` (Evento, Projeto, Turma, Noticia, Resultado).

Geral:

- Integrar o front com a API: trocar `apps/frontend/src/lib/dados.ts` por chamadas à API e mover para
  `packages/shared-types` os tipos de `apps/frontend/src/lib/tipos.ts` que os dois lados usam.
- Rotas do painel administrativo no back-end (login de admin, análise de documentos, relatórios).
- Testes no front-end: Vitest cobre `src/lib`; Playwright + axe cobrem os fluxos principais e a acessibilidade
  (`pnpm --filter frontend test:e2e`). Falta rodar no CI.
- Fotos do site: a página `/admin/fotos` já valida e mostra a prévia; falta a API de upload no back e trocar as fotos
  fictícias (picsum) pelas reais da Secretaria.
- ESLint no back-end.
- Trazer a branch `fix/conformidade-regras-globais` do repositório antigo do back (lockout progressivo no login e
  isolamento de falhas de SMTP), que não estava na `main` na migração.
