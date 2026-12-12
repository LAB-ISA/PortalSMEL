# Código por e-mail no login do painel — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Todo login no painel (admin e gestor) pede um código de 6 dígitos enviado por e-mail, com o navegador lembrado por 30 dias e um aviso na tela quando o código estiver desligado por emergência.

**Architecture:** O login único (`POST /auth/login`) passa a devolver um desafio em vez do token para quem é do painel e não tem um aparelho lembrado válido. Um `CodigoPainelService` novo (módulo `admin-auth`) cria o desafio, manda o código pelo `MailService`, confere o código, reenvia e cria e valida os aparelhos lembrados. No front, a ação `entrar` trata a resposta `codigo` e uma página nova `/entrar/codigo` conclui o login. O desafio e o aparelho ficam em cookies httpOnly.

**Tech Stack:** NestJS 11 + Prisma 6 (MySQL), Next.js 16 (App Router, Server Actions), Jest, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-12-codigo-email-painel-design.md`

## Global Constraints

- Branch `feat/codigo-email-painel`, em cima da `fix/seguranca` (usa `AdminUser.sessoesEncerradasEm`).
- Código: 6 dígitos com `crypto.randomInt(0, 1_000_000)`, zeros à esquerda, válido por **10 min**. **5** códigos errados invalidam o desafio. Reenvio: no mínimo **60 s** entre envios, no máximo **3** reenvios por desafio.
- Desafio e aparelho: 32 bytes aleatórios (`randomBytes(32).toString('base64url')`); no banco só o SHA-256 em hex. Hash do código: SHA-256 de `${desafioId}:${codigo}`; comparação com `timingSafeEqual`.
- Aparelho lembrado: **30 dias** desde a criação; vale só se `createdAt` > `senhaAlteradaEm` e > `sessoesEncerradasEm` da pessoa.
- Cookies do front: `desafio_painel` (httpOnly, 10 min) e `aparelho_painel` (httpOnly, 30 dias), ambos `sameSite: "lax"`, `secure` em produção, `path: "/"`.
- `PAINEL_CODIGO_EMAIL=desligado` desliga o código (qualquer outro valor ou vazio = ligado); aviso no log a cada login sem código.
- Código no log da API só com `NODE_ENV === 'development'` e sem `SMTP_HOST` e sem `MAIL_CAPTURA_ARQUIVO`.
- Textos fixos (pt-BR, copiar como estão):
  - E-mail, assunto: `Seu código para entrar no painel`; corpo: `Seu código para entrar no painel: {codigo}. Vale por 10 minutos. Se não foi você, troque sua senha.`
  - Falha no envio: `Não foi possível enviar o código agora. Tente de novo em instantes.`
  - Código errado: `Código incorreto. Confira o e-mail e tente de novo.`
  - Desafio vencido, inválido ou com 5 erros: `O código venceu. Entre de novo com sua senha.` (com `codigo: 'CODIGO_PAINEL_VENCIDO'`)
  - Reenvio cedo demais: `Aguarde um minuto para pedir outro código.`; limite de reenvios: `Você já pediu código demais. Entre de novo com sua senha.`
  - Faixa da emergência: `A confirmação por código no e-mail está desligada temporariamente. Qualquer pessoa com a sua senha consegue entrar. Avise a TI se você não pediu isso.`
- Mensagens, nomes e comentários em pt-BR; sem menção a Claude/IA em commits.

## Review Focus

1. **Desafio de uma pessoa usado com o e-mail de outra:** o token só sai para o `adminId` gravado no desafio. Teste na Task 1 (`conferirCodigo` devolve o `adminId` do registro, nunca um vindo do pedido).
2. **Código certo usado duas vezes (botão clicado duas vezes, aba duplicada):** o segundo uso dá "venceu". Teste na Task 1.
3. **Pessoa desativada ou com senha redefinida entre a senha e o código:** o código certo não entrega token. Teste na Task 2 (`AuthService.confirmarCodigo` relê a pessoa e recusa `ativo: false`).
4. **Cookie `aparelho_painel` de outra pessoa do painel no mesmo computador:** não pula o código de quem está entrando. Teste na Task 1 (`aparelhoValido` com `adminId` diferente → false).
5. **Código colado com espaço ou hífen (`123 456`, `123-456`):** é aceito. Teste na Task 3 (`normalizarCodigo`).

---

### Task 1: Banco e `CodigoPainelService`

**Files:**
- Modify: `apps/api/prisma/schema.prisma` (modelos novos + relações em `AdminUser`)
- Create: `apps/api/prisma/migrations/20261224120000_codigo_email_painel/migration.sql`
- Create: `apps/api/src/admin-auth/codigo-painel.service.ts`
- Create: `apps/api/src/admin-auth/codigo-painel.service.spec.ts`
- Modify: `apps/api/src/admin-auth/admin-auth.module.ts` (provider + export)
- Modify: `apps/api/src/mail/mail.service.ts`, `apps/api/src/mail/mail.service.spec.ts`

**Interfaces:**
- Produces (Prisma): `CodigoLoginPainel { id, adminId, desafioHash @unique, codigoHash, expiraEm, tentativas Int @default(0), reenvios Int @default(0), enviadoEm, usadoEm?, createdAt }` em `codigos_login_painel`; `AparelhoPainel { id, adminId, tokenHash @unique, expiraEm, ultimoUsoEm?, createdAt }` em `aparelhos_painel`; colunas em snake_case com `@map`; `onDelete: Cascade` para `AdminUser`.
- Produces: `MailService.enviarCodigoPainel(para: string, nome: string, codigo: string): Promise<void>`, que envia na hora (sem fila), lança erro se não houver SMTP nem captura, exceto em `NODE_ENV=development`, onde registra `Código do painel para <para>: <codigo>` no log e retorna.
- Produces: `CodigoPainelService` com:
  - `codigoDesligado(): boolean`
  - `aparelhoValido(adminId: string, token: string | undefined, marcos: { senhaAlteradaEm: Date | null; sessoesEncerradasEm: Date | null }): Promise<boolean>` (atualiza `ultimoUsoEm` quando vale)
  - `criarDesafio(admin: { id: string; nome: string; email: string }): Promise<{ desafio: string; emailMascarado: string }>`
  - `conferirCodigo(desafio: string, codigo: string): Promise<{ adminId: string }>`
  - `reenviar(desafio: string): Promise<{ emailMascarado: string }>`
  - `criarAparelho(adminId: string): Promise<string>` (token cru)
- Produces: `CODIGO_PAINEL_VENCIDO = 'CODIGO_PAINEL_VENCIDO'` exportado de `packages/shared-types/src/index.ts`.

- [ ] **Step 1: Schema e migration.** Modelos acima no `schema.prisma`; `migration.sql` com os dois `CREATE TABLE` (InnoDB, utf8mb4, chaves estrangeiras com `ON DELETE CASCADE`, índices únicos nos hashes e índice em `admin_id`). Rodar `pnpm --filter festival-verao-back exec prisma validate` e `prisma generate`. Esperado: sem erros.

- [ ] **Step 2: Testes do `MailService.enviarCodigoPainel` (falhando).** Em `mail.service.spec.ts`: (a) com `MAIL_CAPTURA_ARQUIVO`, grava uma linha com `to`, o assunto fixo e o texto contendo o código; (b) sem SMTP e sem captura, com `NODE_ENV=production`, rejeita; (c) com `NODE_ENV=development`, resolve sem enviar.

- [ ] **Step 3: Implementar `enviarCodigoPainel`** reaproveitando o `enviar` privado (texto e HTML com `escaparHtml`). Rodar `npx jest src/mail`. Esperado: PASS.

- [ ] **Step 4: Testes do `CodigoPainelService` (falhando).** Prisma mockado (`codigoLoginPainel` e `aparelhoPainel`: `create`, `findUnique`, `update`, `deleteMany`), `MailService` mockado, `ConfigService` falso. Casos:
  - `criarDesafio` grava só hashes (o desafio cru devolvido não aparece em nenhum `create`), `expiraEm` ≈ agora + 10 min, manda o código de 6 dígitos para `admin.email` e devolve `emailMascarado: 'ca***@saquarema.rj.gov.br'` para `carla@saquarema.rj.gov.br`; apaga os vencidos da pessoa (`deleteMany` com `expiraEm: { lt }`).
  - `criarDesafio` com falha do e-mail: apaga o desafio criado e lança `ServiceUnavailableException` com o texto fixo de falha.
  - `conferirCodigo` certo devolve o `adminId` do registro e marca `usadoEm`.
  - Errado: soma `tentativas` e lança 401 `Código incorreto...`; na 5ª, lança 401 com `codigo: 'CODIGO_PAINEL_VENCIDO'`.
  - Desafio inexistente, vencido ou já usado (`usadoEm` preenchido): 401 com `codigo: 'CODIGO_PAINEL_VENCIDO'` (Review Focus 2).
  - `reenviar` antes de 60 s desde `enviadoEm`: `HttpException` 429 com `Aguarde um minuto...`; com `reenvios: 3`: 429 com `Você já pediu código demais...`; dentro do limite: troca `codigoHash`, zera `tentativas`, soma `reenvios`, atualiza `enviadoEm` e `expiraEm`.
  - `aparelhoValido`: token ausente → false; hash inexistente → false; `adminId` diferente → false (Review Focus 4); vencido → false; criado antes de `senhaAlteradaEm` ou de `sessoesEncerradasEm` → false; válido → true e atualiza `ultimoUsoEm`.
  - `criarAparelho` grava só o hash e `expiraEm` ≈ agora + 30 dias.
  - `codigoDesligado` é true só com `PAINEL_CODIGO_EMAIL=desligado`.

- [ ] **Step 5: Implementar `CodigoPainelService`** (constantes de tempo e limites no topo do arquivo, máscara do e-mail igual à do balcão: 2 primeiros caracteres + `***@domínio`). Registrar no `AdminAuthModule` (providers e exports) e importar `MailModule` se ainda não estiver. Rodar `npx jest src/admin-auth src/mail`. Esperado: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/prisma apps/api/src/admin-auth apps/api/src/mail packages/shared-types/src/index.ts
git commit -m "feat(painel): desafio e código por e-mail, aparelho lembrado (serviço e banco)"
```

### Task 2: Login único com a segunda etapa e fim do login antigo

**Files:**
- Modify: `packages/shared-types/src/index.ts`
- Modify: `apps/api/src/auth/auth.service.ts`, `auth.service.spec.ts`, `auth.controller.ts`, `auth.controller.spec.ts`
- Modify: `apps/api/src/auth/dtos/login-unico.dto.ts`
- Create: `apps/api/src/auth/dtos/codigo-painel.dto.ts`
- Modify: `apps/api/src/admin-auth/admin-auth.controller.ts`, `admin-auth.controller.spec.ts`, `admin-auth.service.ts`, `admin-auth.service.spec.ts` (sai `login`/`POST /admin/auth/login`; `buscarPerfil` ganha a flag)

**Interfaces:**
- Consumes: `CodigoPainelService` (Task 1).
- Produces (shared-types):
  - `RespostaLoginUnico` ganha `| { tipo: 'codigo'; desafio: string; emailMascarado: string }`.
  - `RespostaCodigoPainel = { tipo: 'admin' } & AuthAdminResposta & { aparelho: string }`.
  - `AdminLogado` ganha `codigoEmailDesligado?: boolean`.
- Produces (DTOs): `LoginUnicoDto.aparelho?: string` (`@IsOptional @IsString @MaxLength(100)`); `ConfirmarCodigoPainelDto { desafio: string (MaxLength 100); codigo: string (@Matches(/^\d{6}$/, { message: 'Digite os 6 números do código.' })) }`; `ReenviarCodigoPainelDto { desafio: string }`.
- Produces (endpoints): `POST /auth/login/codigo` → `RespostaCodigoPainel`; `POST /auth/login/codigo/reenviar` → `{ emailMascarado: string }`. Ambos com `@Throttle({ default: { limit: 10, ttl: 900_000 } })`.
- Produces: `AuthService.confirmarCodigo(dto): Promise<RespostaCodigoPainel>` e `AuthService.reenviarCodigo(dto)`.

- [ ] **Step 1: Testes do `AuthService` (falhando)** em `auth.service.spec.ts`:
  - Pessoa do painel com senha certa e sem aparelho válido: chama `criarDesafio` e devolve `{ tipo: 'codigo', ... }`, sem `accessToken`.
  - Com `aparelhoValido` true: devolve `{ tipo: 'admin', accessToken }`, como hoje.
  - Com `codigoDesligado()` true: devolve o token sem desafio.
  - Senha errada: continua 401 sem chamar `criarDesafio`.
  - Cidadão: inalterado.
  - `confirmarCodigo` certo: relê a pessoa pelo `adminId` do desafio e devolve token + `aparelho` de `criarAparelho`; pessoa com `ativo: false` → 401 `E-mail ou senha inválidos.` (Review Focus 3).

- [ ] **Step 2: Implementar.** No `login`, depois de `conferirSenha` do admin: se `codigoDesligado()` → logger.warn + token; senão `aparelhoValido(admin.id, dto.aparelho, { senhaAlteradaEm, sessoesEncerradasEm })` (incluir os dois campos no `select`) → token; senão `criarDesafio`. Endpoints novos no `AuthController`. Rodar `npx jest src/auth`. Esperado: PASS.

- [ ] **Step 3: Remover o login antigo do painel.** Apagar `POST /admin/auth/login`, `AdminAuthService.login`, `AdminLoginDto` (se ficar sem uso) e os testes deles. `buscarPerfil` passa a devolver `codigoEmailDesligado: this.codigoPainel.codigoDesligado()` (teste em `admin-auth.service.spec.ts`). Rodar `npx jest src/admin-auth src/auth` e `pnpm --filter festival-verao-back lint`. Esperado: PASS.

- [ ] **Step 4: Commit**

```bash
git add packages/shared-types apps/api/src/auth apps/api/src/admin-auth
git commit -m "feat(painel): login único pede o código por e-mail; sai o POST /admin/auth/login"
```

### Task 3: Tela do código no site

**Files:**
- Create: `apps/web/src/lib/codigo-painel.ts`, `apps/web/src/lib/codigo-painel.test.ts`
- Modify: `apps/web/src/lib/api/sessao.ts` (cookies do desafio e do aparelho)
- Modify: `apps/web/src/app/(acesso)/acoes.ts` (`entrar`)
- Create: `apps/web/src/app/(acesso)/acoes-codigo.ts`
- Create: `apps/web/src/app/(acesso)/entrar/codigo/page.tsx`
- Create: `apps/web/src/components/acesso/FormularioCodigo.tsx` (seguir a pasta dos formulários de acesso que já existe, se for outra)
- Modify: `apps/web/src/app/admin/acoes.ts` (`sairDeTodosAdmin` também apaga `aparelho_painel`)

**Interfaces:**
- Consumes: endpoints e tipos da Task 2.
- Produces: `normalizarCodigo(texto: string): string | null` (tira tudo que não é dígito; devolve os 6 dígitos ou null); `gravarDesafio(desafio: string, emailMascarado: string)`, `lerDesafio(): Promise<{ desafio: string; emailMascarado: string } | undefined>`, `limparDesafio()`, `gravarAparelho(token: string)`, `lerAparelho()`, `limparAparelho()` em `sessao.ts` (o e-mail mascarado vai junto no cookie do desafio, como JSON).
- Produces: ações `confirmarCodigo(estado, dados)`, `reenviarCodigo(estado, dados)` e `usarOutraConta()` em `acoes-codigo.ts`.

- [ ] **Step 1: Testes de `normalizarCodigo` (falhando):** `'123456'`, `' 123 456 '` e `'123-456'` → `'123456'` (Review Focus 5); `'12345'`, `'1234567'` e `'abcdef'` → `null`.

- [ ] **Step 2: Implementar `codigo-painel.ts` e os cookies em `sessao.ts`.** Rodar `pnpm --filter web test`. Esperado: PASS.

- [ ] **Step 3: Ação `entrar`.** Mandar `aparelho: await lerAparelho()` no corpo. Se `resposta.tipo === 'codigo'`: `gravarDesafio`, `redirect('/entrar/codigo' + (volta ? '?volta=' + encodeURIComponent(volta) : ''))`.

- [ ] **Step 4: Página e ações do código.** A página lê `lerDesafio()`; sem desafio, `redirect('/entrar')`. Mostra "Digite o código que enviamos para {emailMascarado}", campo `inputMode="numeric"`, `autoComplete="one-time-code"`, `maxLength={7}`, rótulo "Código", botão "Entrar", botão "Reenviar código" e botão "Usar outra conta". `confirmarCodigo`: `normalizarCodigo` (null → erro de campo `Digite os 6 números do código.`), `POST /auth/login/codigo`; sucesso → `limparSessao('usuario')`, `gravarSessao('admin', accessToken)`, `gravarAparelho(aparelho)`, `limparDesafio()`, `redirect(destinoAposLogin('admin', volta))`; erro com `codigo === CODIGO_PAINEL_VENCIDO` → `limparDesafio()` e `redirect('/entrar?codigo=vencido')`, e a tela `/entrar` mostra o texto fixo de desafio vencido; outro erro → mensagem da API. `reenviarCodigo` mostra "Enviamos um código novo." ou a mensagem da API. `usarOutraConta` limpa o desafio e vai para `/entrar`.

- [ ] **Step 5: `sairDeTodosAdmin`** também chama `limparAparelho()`.

- [ ] **Step 6: Verificar.** `pnpm --filter web lint && pnpm --filter web test && pnpm --filter web build`. Esperado: tudo verde.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src
git commit -m "feat(painel): tela do código por e-mail e aparelho lembrado no login"
```

### Task 4: Faixa da emergência no painel

**Files:**
- Create: `apps/web/src/components/admin/AvisoCodigoDesligado.tsx`
- Modify: `apps/web/src/app/admin/(painel)/layout.tsx`

**Interfaces:**
- Consumes: `AdminLogado.codigoEmailDesligado` (Task 2) via `adminAtual()` de `src/lib/api/admin.ts`.

- [ ] **Step 1: Componente assíncrono** `AvisoCodigoDesligado()`: chama `adminAtual()`; se `codigoEmailDesligado` não for true, devolve `null`; senão, uma faixa `role="status"` (fundo amarelo da paleta, texto `text-tinta`, ícone `alerta`) com o texto fixo da emergência.

- [ ] **Step 2: Layout.** Renderizar dentro de `<Suspense fallback={null}>` no topo do `<main>`, antes do conteúdo, com `print:hidden`.

- [ ] **Step 3: Verificar.** `pnpm --filter web build`. Esperado: verde. Conferência manual: com `PAINEL_CODIGO_EMAIL=desligado` na API de dev, entrar como admin mostra a faixa; sem a variável, ela some.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/admin/AvisoCodigoDesligado.tsx "apps/web/src/app/admin/(painel)/layout.tsx"
git commit -m "feat(painel): faixa de aviso quando o código por e-mail estiver desligado"
```

### Task 5: Testes de tela e documentação

**Files:**
- Modify: `apps/web/e2e/contas.ts` (`codigoDoEmail(para: string): Promise<string>`)
- Modify: `apps/web/e2e/autenticacao.setup.ts` (Carla passa pelo código)
- Create: `apps/web/e2e/codigo-painel.spec.ts`
- Modify: `apps/web/e2e/acessibilidade.spec.ts` (incluir `/entrar/codigo` com um desafio válido, se o setup permitir; senão, cobrir no spec novo com o axe)
- Modify: `.env.example`, `apps/api/.env.example`, `docs/operacao.md`, `CLAUDE.md` (fora do git)

**Interfaces:**
- Produces: `codigoDoEmail(para)`, que espera o e-mail mais recente para `para` com o assunto `Seu código para entrar no painel` e devolve os 6 dígitos do texto.

- [ ] **Step 1: Setup da Carla.** Depois de "Entrar", esperar `/entrar/codigo`, preencher "Código" com `await codigoDoEmail(CARLA.email)`, clicar "Entrar" e esperar `/admin`.

- [ ] **Step 2: Spec `codigo-painel.spec.ts`** (só no projeto `computador`):
  - Contexto novo, login da Carla → pede código; código errado → `Código incorreto...`; código certo → `/admin`.
  - Mesmo contexto, sair e entrar de novo → vai direto para `/admin`, sem código (aparelho lembrado).
  - "Sair de todos os aparelhos" e entrar de novo → pede código.
  - Checagem do axe na página do código, sem problema sério ou crítico.

- [ ] **Step 3: Rodar** `pnpm --filter web test:e2e`. Esperado: todos passam, inclusive o setup.

- [ ] **Step 4: Documentação.** `.env.example` (as duas cópias): `PAINEL_CODIGO_EMAIL=` com comentário de emergência. `docs/operacao.md`: seção "Código do painel por e-mail" (como funciona, como desligar na emergência e que a faixa aparece no painel, e o código no log em dev). `CLAUDE.md`: endpoints novos, saída do `POST /admin/auth/login`, variável e rota `/entrar/codigo`.

- [ ] **Step 5: Verificação final.** `pnpm build && pnpm test && pnpm lint`. Esperado: tudo verde.

- [ ] **Step 6: Commit**

```bash
git add apps/web/e2e .env.example apps/api/.env.example docs/operacao.md
git commit -m "test(e2e): login do painel com código por e-mail e aparelho lembrado; docs"
```
