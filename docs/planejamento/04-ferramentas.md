# 04. Ferramentas

| O quê | Ferramenta | Por quê |
|-------|-----------|---------|
| Organização do código | Monorepo pnpm workspaces + Turborepo | Front, back e tipos compartilhados no mesmo repositório, com build e testes em ordem (modelo do Marquo). |
| API | NestJS 11 | Módulos, guards e validação por DTO; o back-end original já era Nest. |
| Banco | MySQL + Prisma 6 | MySQL já é usado na Prefeitura; Prisma dá migrations versionadas e tipos. |
| Site e painel | Next.js 16 (App Router, `cacheComponents`) + Tailwind 4 | Server Components e Server Actions: o navegador nunca fala direto com a API, e a sessão fica em cookie httpOnly. |
| Tipos e regras compartilhadas | `@festival-de-verao/shared-types` | A mesma validação no back e no front (resultado, senha, links dos avisos). |
| Autenticação | JWT separado para cidadão e organização, código por e-mail no painel | Isola os dois públicos; segundo fator para quem tem acesso aos dados. |
| E-mail | Nodemailer + fila no banco | Confirmação, avisos e lembretes, com nova tentativa quando o SMTP falha. |
| Imagens | sharp (WebP) | Fotos públicas leves; o navegador reduz a foto antes de enviar. |
| Antivírus | ClamAV | Os documentos enviados pelo cidadão passam por ele antes de serem gravados. |
| Testes | Jest (API), Vitest (front), Playwright + axe (telas) | Unidade sem banco e testes de tela com a API real. |
| Servidor | nginx + PM2, backup com mysqldump cifrado com `age` | Infra simples, num servidor da Prefeitura (`infra/README.md`). |

## O que mudou em relação ao plano original

O plano do Festival (`docs/plano_arquitetura_festival_verao.md`) previa dois repositórios (`FestivalVerao-Back` e
`FestivalVerao-Front`), shadcn/ui, React Hook Form e Zod no front, documentos de até 1 MB e conta só para o
representante da equipe. Na prática:

- os dois repositórios viraram um monorepo, com o histórico preservado;
- os formulários usam Server Actions com validação própria em `src/lib` (e class-validator na API);
- o limite de envio passou a ser 10 MB (`MAX_UPLOAD_SIZE_BYTES`), com a foto reduzida no navegador;
- dupla e equipe ganharam o link da equipe, então cada integrante pode ter conta.

Essas mudanças foram feitas antes de o projeto ter ADRs e estão registradas nos designs de cada etapa
(`docs/superpowers/specs/`). As decisões a partir de 15/12/2026 estão em `docs/adr/`.
