# Festival de Verão Saquarema

Plataforma de inscrições esportivas do Festival de Verão Saquarema: site do participante, painel da organização e API.

> **English version below.**

## Estrutura

Monorepo com pnpm workspaces e Turborepo.

```
apps/
  backend/        API em NestJS (inscrições, vagas, lista de espera, documentos)
  frontend/       site e painel em Next.js (App Router) + Tailwind
packages/
  database/       Prisma (schema, migrations, seed) → @festival-de-verao/database
  shared-types/   tipos compartilhados entre back e front → @festival-de-verao/shared-types
docs/             roadmap e documentação
deploy/           exemplos de nginx, PM2 e backup
scripts/          scripts de desenvolvimento
```

## Como rodar

Precisa de Node.js 20+, pnpm 9 (`corepack enable`) e Docker (para o MySQL de desenvolvimento).

```bash
pnpm install
cp .env.example apps/backend/.env
cp .env.example packages/database/.env
docker compose up -d --wait mysql
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- Site: http://localhost:3000
- API: http://localhost:3333/api (Swagger em http://localhost:3333/api/docs)

`pnpm dev` sobe o MySQL do `docker-compose.yml` sozinho se nada estiver respondendo na porta 3306.

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm dev` | Sobe o MySQL (se precisar), a API e o site |
| `pnpm build` | Gera o Prisma Client e compila tudo |
| `pnpm lint` | ESLint |
| `pnpm test` | Testes (Jest no backend) |
| `pnpm db:migrate` | Cria e aplica migrations em desenvolvimento |
| `pnpm db:seed` | Popula modalidades, categorias e o admin inicial |
| `pnpm db:studio` | Abre o Prisma Studio |

Deploy: veja [deploy/README.md](deploy/README.md).

---

# Festival de Verão Saquarema (English)

Sports registration platform for the Saquarema Summer Festival: participant site, organizers' dashboard and API.

## Structure

pnpm workspaces + Turborepo monorepo.

- `apps/backend`: NestJS API (registrations, slots, waiting list, documents)
- `apps/frontend`: Next.js (App Router) + Tailwind site and dashboard
- `packages/database`: Prisma schema, migrations and seed (`@festival-de-verao/database`)
- `packages/shared-types`: types shared by backend and frontend (`@festival-de-verao/shared-types`)
- `docs/`, `deploy/`, `scripts/`: docs, deployment examples and dev scripts

## Getting started

Requires Node.js 20+, pnpm 9 (`corepack enable`) and Docker (for the development MySQL).

```bash
pnpm install
cp .env.example apps/backend/.env
cp .env.example packages/database/.env
docker compose up -d --wait mysql
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- Site: http://localhost:3000
- API: http://localhost:3333/api (Swagger at http://localhost:3333/api/docs)

Main scripts: `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm test`, `pnpm db:migrate`, `pnpm db:seed`, `pnpm db:studio`.
Deployment: see [deploy/README.md](deploy/README.md).
