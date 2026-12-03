# @festival-de-verao/database

Pacote de persistência do Festival de Verão: schema do Prisma (MySQL), migrations, seed e o Prisma Client exportado.
O backend importa daqui (`import { PrismaClient, InscricaoStatus } from '@festival-de-verao/database'`), nunca direto
de `@prisma/client`.

## Configuração local

A partir da raiz do monorepo:

```bash
pnpm install
cp .env.example packages/database/.env
docker compose up -d --wait mysql
pnpm db:migrate
pnpm db:seed
```

O seed cria as modalidades e categorias iniciais e o admin geral (`ADMIN_INITIAL_EMAIL` / `ADMIN_INITIAL_PASSWORD`).

## Scripts

| Comando | Finalidade |
|---|---|
| `pnpm db:generate` | Gera o Prisma Client. |
| `pnpm db:migrate` | Cria e aplica migrations em desenvolvimento. |
| `pnpm --filter @festival-de-verao/database db:deploy` | Aplica migrations versionadas em deploy. |
| `pnpm db:seed` | Popula o banco com dados iniciais. |
| `pnpm db:studio` | Abre o Prisma Studio. |
