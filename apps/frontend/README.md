# Portal de Esporte e Lazer de Saquarema · Front-end

Site do portal da Secretaria Municipal de Esporte e Lazer (eventos, projetos, notícias, calendário e resultados), a
conta do cidadão (inscrições no Festival de Verão, matrículas, dependentes e documentos) e o painel da organização.

> **English version below.**

## Como funciona

- Next.js (App Router, `cacheComponents`) com React, TypeScript e Tailwind CSS 4. Fonte Gilroy em `src/app/fonts`.
- O navegador nunca fala com a API direto. Páginas e Server Actions chamam a API do Nest pelo servidor do Next
  (`src/lib/api/cliente.ts`), com o token guardado em cookie `httpOnly` (`sessao` para o cidadão, `sessao_admin` para o
  painel). Arquivos privados passam pelas rotas `src/app/arquivos` e `src/app/admin/arquivos`.
- Conteúdo público (eventos, projetos, notícias, resultados, fotos e redes) fica em cache por alguns minutos
  (`src/lib/api/conteudo.ts`); o painel limpa o cache quando salva.
- `src/proxy.ts` manda para `/entrar` quem abre uma área logada sem o cookie. Quem valida a sessão é a API.

## Como rodar

Precisa do Node.js 20 ou mais novo, do pnpm e da API no ar (veja o README da raiz). Crie `apps/frontend/.env.local` a
partir de `.env.example` (`API_URL`, só lida pelo servidor) e rode:

```bash
pnpm --filter frontend dev
```

Depois abra http://localhost:3000.

| Comando | O que faz |
| --- | --- |
| `pnpm --filter frontend build` | Versão de produção (não precisa da API no ar) |
| `pnpm --filter frontend start` | Sobe a versão de produção |
| `pnpm --filter frontend lint` | ESLint |
| `pnpm --filter frontend test` | Testes do Vitest (`src/lib` e ações) |
| `pnpm --filter frontend test:e2e` | Testes de tela com Playwright e axe, no computador e no celular, com API e banco de teste |

## Onde mexer

```
src/
  app/
    (site)/        páginas públicas e a conta do cidadão (minha-conta, inscrição, matrícula)
    (acesso)/      entrar, criar conta, confirmar e-mail, esqueci a senha, convite e autorização do responsável
    admin/(painel) painel: eventos, modalidades, categorias, inscrições, documentos, lista de espera, relatórios,
                   resultados, projetos, notícias, fotos e redes
    arquivos/      repasse de documentos e fotos vindos da API
  components/      site/, admin/ e ui/
  lib/
    api/           chamadas à API (uma função por recurso) e sessão
    *.ts           regras de tela testadas com Vitest (datas, máscaras, destino depois do login...)
e2e/               testes do Playwright
```

---

# Saquarema Sports and Leisure Portal · Front-end

Website of the Sports and Leisure Department portal (events, projects, news, calendar and results), the citizen account
(Summer Festival registrations, class enrollments, dependents and documents) and the staff dashboard.

## How it works

- Next.js (App Router, `cacheComponents`), React, TypeScript and Tailwind CSS 4.
- The browser never calls the API directly: pages and Server Actions call the NestJS API from the Next server, with the
  token kept in an `httpOnly` cookie. Public content is cached for a few minutes and the dashboard clears it on save.

## Getting started

Requires Node.js 20+, pnpm and the API running (see the root README). Copy `.env.example` to `.env.local` (`API_URL`)
and run `pnpm --filter frontend dev`, then open http://localhost:3000. Other commands: `build`, `start`, `lint`,
`test` (Vitest) and `test:e2e` (Playwright + axe).
