# Roadmap

## Feito

- Back-end (NestJS + Prisma + MySQL): cadastro e login do representante, recuperação de senha por e-mail, modalidades,
  inscrições com controle automático de vagas, lista de espera, substituição de integrante, cancelamento e
  documentos obrigatórios.
- Front-end: protótipo visual completo do site do participante e do painel da organização, com dados fictícios.
- Monorepo (pnpm + Turborepo) juntando front e back, com Prisma em `packages/database`.

## Próximos passos

- Integrar o front com a API: trocar `apps/frontend/src/lib/dados.ts` por chamadas à API e mover para
  `packages/shared-types` os tipos de `apps/frontend/src/lib/tipos.ts` que os dois lados usam.
- Rotas do painel administrativo no back-end (login de admin, análise de documentos, relatórios).
- Testes no front-end (Vitest para componentes e Playwright para e2e).
- ESLint no back-end.
- Trazer a branch `fix/conformidade-regras-globais` do repositório antigo do back (lockout progressivo no login e
  isolamento de falhas de SMTP), que não estava na `main` na migração.
