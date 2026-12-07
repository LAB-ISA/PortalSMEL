# Etapa 1: conta real — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Login, cadastro com confirmação de e-mail, recuperação de senha, perfil, dependentes e documentos do perfil
funcionando de ponta a ponta (Nest + MySQL + Next), e o login do painel real.

**Architecture:** O back (NestJS + Prisma) ganha confirmação de e-mail, `GET/PATCH /users/me`, dependentes e
documentos do perfil. O front passa a buscar dados no servidor via `src/lib/api/*` (só servidor). A sessão fica num
cookie `httpOnly` gravado por Server Actions, e o `proxy.ts` barra quem chega sem cookie. Os tipos do contrato ficam em
`packages/shared-types`.

**Tech Stack:** NestJS 11, Prisma 6 + MySQL 8.4, class-validator, Jest; Next.js 16.4 (App Router, `cacheComponents`),
React 19.3, Tailwind 4, Vitest, Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-07-dados-reais-design.md` (seções "Integração front ↔ API" e "Conta").

## Global Constraints

- Branch `feat/conta-real` (criada a partir de `docs/design-dados-reais`, que tem o design). Commits pequenos, sem push
  nem merge, e sem nenhuma menção a Claude/IA nas mensagens.
- Código, mensagens de erro, textos de tela e docs em pt-BR.
- Next 16 tem mudanças incompatíveis: antes de escrever código do front, leia em
  `apps/frontend/node_modules/next/dist/docs/01-app/` os arquivos `02-guides/authentication-with-cache-components.md`,
  `01-getting-started/16-proxy.md`, `02-guides/forms.md`, `02-guides/server-actions.md` e
  `03-api-reference/04-functions/cookies.md`. Com `cacheComponents`, ler `cookies()` fora de `<Suspense>` quebra o build.
- O token nunca chega ao navegador. Cookies: `sessao` (cidadão, 7 dias) e `sessao_admin` (painel, 8 horas), com
  `httpOnly`, `sameSite: "lax"`, `path: "/"` e `secure` só quando `NODE_ENV === "production"`.
- Toda checagem de dono fica no serviço do back: recurso de outra pessoa ⇒ 404 "não encontrado", nunca 403 (não
  revela que o recurso existe).
- Entradas do back validadas com class-validator (padrão do projeto). Respostas de erro no formato
  `{ statusCode, message, error }` do `HttpExceptionPtFilter`. Para códigos de máquina, use o campo extra `codigo`,
  porque o filtro sobrescreve `error`.
- A URL da API vem só de `API_URL` (variável de servidor do front). Nenhum caminho de requisição é montado com
  texto livre do usuário: ids entram via `encodeURIComponent`.
- Migrations versionadas em `apps/backend/prisma/migrations`. Nada de segredo no código.
- Antes de concluir: `pnpm build && pnpm test && pnpm lint` na raiz, mais `pnpm --filter frontend test` e
  `pnpm --filter frontend test:e2e`, todos verdes.
- Fica **fora** desta etapa, ainda com dados fictícios: inscrições (lista, detalhe, convite, autorização, pendências
  de inscrição em "Minha conta"), conteúdo público e as telas do painel além do login. Não mexa nelas além do
  necessário para compilar.

## Review Focus

1. **Redirecionamento aberto:** `/entrar?volta=//site-malicioso.com` ou `volta=https://...` depois do login precisa
  cair em `/minha-conta`, nunca fora do site. Teste: `destinoSeguro` (Task 6).
2. **IDOR:** quem está logado tenta ler, editar ou apagar o dependente ou o documento de outra pessoa trocando o id.
  Precisa receber 404. Testes nos serviços (Tasks 4 e 5).
3. **Sessão vencida ou conta desativada com cookie ainda presente:** a página não pode quebrar com erro 500. Ela manda
  para `/entrar`. Teste: `usuarioAtual` devolve `null` em 401 (Task 6).
4. **Arquivo grande, vazio ou de tipo falso no upload:** a pessoa precisa ver a mensagem da API ("excede o limite…",
  "Formato de arquivo inválido…"), não um erro genérico nem 413 do Next. Teste: `api()` preserva mensagem e status
  413 (Task 6). Configuração: limite de corpo das Server Actions ≥ `MAX_UPLOAD_SIZE_BYTES` (Task 10).
5. **Anti-enumeração:** "reenviar confirmação" e "esqueci a senha" com e-mail inexistente devolvem a mesma mensagem
  de sucesso. Login de conta não confirmada **com senha errada** responde "E-mail ou senha inválidos.", sem revelar
  que a conta existe. Testes no `UsersService` (Task 2).

---

### Task 1: Contrato em `shared-types` e migration do Prisma

**Files:**
- Modify: `packages/shared-types/src/index.ts`
- Modify: `apps/backend/package.json`, `apps/frontend/package.json` (dependência `"@festival-de-verao/shared-types": "workspace:*"`)
- Modify: `apps/backend/prisma/schema.prisma`
- Create: `apps/backend/prisma/migrations/<timestamp>_conta_real/migration.sql` (gerada)
- Modify: `apps/backend/prisma/seed.ts` (tipos de documento)

**Interfaces:**
- Produces (em `@festival-de-verao/shared-types`, usados por todas as tasks):

```ts
export type Genero = 'FEMININO' | 'MASCULINO' | 'OUTRO' | 'NAO_INFORMADO';
export interface PerfilUsuario {
  id: string; nomeCompleto: string; cpf: string; email: string;
  dataNascimento: string; // AAAA-MM-DD
  telefone: string | null; cidade: string | null; genero: Genero | null;
}
export interface Dependente { id: string; nomeCompleto: string; cpf: string; dataNascimento: string; genero: Genero | null }
export type StatusDocumentoPessoa = 'EM_ANALISE' | 'APROVADO' | 'RECUSADO';
export interface TipoDocumentoResumo { id: string; slug: string; nome: string; descricao: string | null; reaproveitavel: boolean }
export interface DocumentoPessoaResumo {
  id: string; tipoSlug: string; nomeArquivo: string; enviadoEm: string; // ISO
  status: StatusDocumentoPessoa; motivoRecusa: string | null;
}
export interface PessoaDoPerfil { tipo: 'titular' | 'dependente'; id: string; nome: string }
export interface DocumentosDoPerfil {
  tipos: TipoDocumentoResumo[]; // só os reaproveitáveis e ativos, por `ordem`
  pessoas: { pessoa: PessoaDoPerfil; documentos: DocumentoPessoaResumo[] }[]; // titular primeiro
  limiteBytes: number;
}
export interface AuthUsuarioResposta { accessToken: string; user: PerfilUsuario }
export interface AdminLogado { id: string; nome: string; email: string; role: 'ADMIN' | 'GESTOR_MODALIDADE' }
export interface AuthAdminResposta { accessToken: string; admin: AdminLogado }
export interface MensagemApi { message: string }
export const CODIGO_EMAIL_NAO_CONFIRMADO = 'EMAIL_NAO_CONFIRMADO';
// ApiErrorBody (já existe) ganha: codigo?: string;
```

- Produces (Prisma):
  - `enum Genero { FEMININO MASCULINO OUTRO NAO_INFORMADO }`, `enum DocumentoPessoaStatus { EM_ANALISE APROVADO RECUSADO }`.
  - `User` ganha `telefone String? @db.VarChar(20)`, `cidade String? @db.VarChar(120)`, `genero Genero?`,
    `emailConfirmadoEm DateTime? @map("email_confirmado_em")`,
    `emailConfirmacaoTokenHash String? @unique @map("email_confirmacao_token_hash") @db.VarChar(64)`,
    `emailConfirmacaoExpiraEm DateTime? @map("email_confirmacao_expira_em")`,
    `emailConfirmacaoEnviadoEm DateTime? @map("email_confirmacao_enviado_em")`, e as relações `dependentes`, `documentos`.
  - `Dependente` (`dependentes`): `id` uuid, `responsavelId` → `User` (onDelete Cascade), `nomeCompleto` VarChar(150),
    `cpf` Char(11), `dataNascimento` Date, `genero Genero?`, timestamps; `@@unique([responsavelId, cpf])`, `@@index([responsavelId])`.
  - `TipoDocumento` (`tipos_documento`): `id` uuid, `slug` unique VarChar(60), `nome` VarChar(120), `descricao` Text?,
    `reaproveitavel Boolean`, `ordem Int @default(0)`, `ativo Boolean @default(true)`, timestamps.
  - `DocumentoPessoa` (`documentos_pessoa`): `id` uuid, `tipoId` → `TipoDocumento` (Restrict),
    `usuarioId String?` → `User` (Cascade), `dependenteId String?` → `Dependente` (Cascade),
    `donoChave String @db.VarChar(50)` (`"U:<usuarioId>"` ou `"D:<dependenteId>"`, mesmo truque do `alvoChave` atual
    contra NULL em UNIQUE), `caminhoArquivo` VarChar(500), `mimeType` VarChar(100), `tamanhoBytes Int`,
    `nomeArquivo` VarChar(150), `status DocumentoPessoaStatus @default(EM_ANALISE)`, `motivoRecusa` VarChar(300)?,
    `avaliadoPorId String?` → `AdminUser` (SetNull), `avaliadoEm DateTime?`, timestamps;
    `@@unique([donoChave, tipoId])`, `@@index([status])`.
  - O que existe (`DocumentoInscricao`, enum `DocumentoTipo`) **não muda** nesta etapa.

- [ ] **Step 1:** Escreva os tipos acima em `packages/shared-types/src/index.ts` e rode `pnpm --filter @festival-de-verao/shared-types build`. Esperado: sem erro, `dist/index.d.ts` com os novos tipos.
- [ ] **Step 2:** Adicione a dependência `workspace:*` nos dois apps e rode `pnpm install`. Esperado: `node_modules/@festival-de-verao/shared-types` existe em `apps/backend` e `apps/frontend`.
- [ ] **Step 3:** Altere o `schema.prisma` como descrito e rode `pnpm --filter festival-verao-back exec prisma validate`. Esperado: "The schema ... is valid".
- [ ] **Step 4:** Com o MySQL do docker-compose no ar, rode `pnpm --filter festival-verao-back exec prisma migrate dev --create-only --name conta_real`. Acrescente ao fim do `migration.sql` gerado `UPDATE users SET email_confirmado_em = created_at WHERE email_confirmado_em IS NULL;` (contas antigas não ficam trancadas). Aplique com `pnpm db:migrate`. Esperado: migration aplicada e client gerado.
- [ ] **Step 5:** No `seed.ts`, faça upsert por `slug` destes tipos (nome; reaproveitável; ordem):
  `identidade` "Documento de identidade (RG ou CNH)"; sim; 1 ·
  `comprovante-residencia` "Comprovante de residência"; sim; 2 ·
  `atestado-medico` "Atestado médico"; sim; 3 ·
  `comprovante-natacao` "Comprovante de habilidade em natação"; sim; 4 ·
  `documento-responsavel` "Documento do responsável"; sim; 5 ·
  `termo-menor` "Autorização do responsável (termo do menor)"; não; 6 ·
  `declaracao-categoria` "Declaração de categoria"; não; 7 ·
  `termo-responsabilidade` "Termo de responsabilidade assinado"; não; 8.
  Rode `pnpm db:seed` duas vezes. Esperado: nenhum erro e 8 linhas em `tipos_documento`.
- [ ] **Step 6:** Rode `pnpm --filter festival-verao-back test`. Esperado: a suíte atual continua verde.
- [ ] **Step 7:** Commit: `feat(conta): contrato compartilhado e tabelas de dependentes e documentos do perfil`.

### Task 2: Confirmação de e-mail no cadastro e no login

**Files:**
- Modify: `apps/backend/src/users/users.service.ts`, `users.controller.ts`, `users.service.spec.ts`, `users.controller.spec.ts`
- Modify: `apps/backend/src/users/dtos/create-user.dto.ts`, `reset-password.dto.ts`
- Create: `apps/backend/src/users/dtos/confirmar-email.dto.ts`, `reenviar-confirmacao.dto.ts`
- Modify: `apps/backend/src/mail/mail.service.ts`, `mail.service.spec.ts`

**Interfaces:**
- Consumes: Task 1 (`PerfilUsuario`, `MensagemApi`, `CODIGO_EMAIL_NAO_CONFIRMADO`, campos novos de `User`).
- Produces:
  - `POST /users/cadastro` → **201 `MensagemApi`**, sem token: `{ message: "Conta criada. Enviamos um link de confirmação para o seu e-mail." }`. Grava o hash SHA-256 do token aleatório (32 bytes hex), `emailConfirmacaoExpiraEm = agora + 24 h` e `emailConfirmacaoEnviadoEm = agora`, e manda o e-mail sem bloquear a resposta. Falha de SMTP só gera log, como em `solicitarRecuperacaoSenha`.
  - `POST /users/login` com senha certa e `emailConfirmadoEm` nulo → **403** `{ message: "Confirme seu e-mail para entrar. Se não achar o link, peça outro.", codigo: "EMAIL_NAO_CONFIRMADO" }`. Senha errada continua 401 "E-mail ou senha inválidos.".
  - `POST /users/confirmar-email` body `{ token }` (mesmas regras de tamanho do token de redefinir senha) → 200 `AuthUsuarioResposta` (já entra logado) e limpa hash e expiração. Token inexistente ou vencido → 400 "Link de confirmação inválido ou expirado.".
  - `POST /users/reenviar-confirmacao` body `{ email }` → sempre 200 `{ message: "Se o e-mail estiver cadastrado e ainda não confirmado, enviamos um novo link." }`. Só reenvia se a conta existe, está ativa, não confirmada e `emailConfirmacaoEnviadoEm` tem mais de 60 s. `@Throttle({ default: { limit: 5, ttl: 900_000 } })`.
  - `MailService.enviarConfirmacaoEmail(email: string, nomeCompleto: string, rawToken: string): Promise<void>`, com link `${frontend}/confirmar-email?token=...`, assunto "Confirme seu e-mail — Esporte e Lazer Saquarema" e validade de 24 horas no texto. Mesmo tratamento de SMTP ausente do e-mail de recuperação.
  - `CreateUserDto.senha` e `ResetPasswordDto.novaSenha` passam a exigir letra e número: `@Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: 'A senha precisa ter letras e números.' })`.

- [ ] **Step 1: Testes que falham** em `users.service.spec.ts`:
  - `cadastrar: cria conta sem token de acesso e envia o link de confirmação`: espera `{ message: ... }`, `prisma.user.create` chamado com `emailConfirmacaoTokenHash` de 64 caracteres e `emailConfirmacaoExpiraEm` ≈ agora + 24 h, e `mail.enviarConfirmacaoEmail` chamado com o token **cru** (o hash dele é igual ao gravado).
  - `cadastrar: falha de SMTP não derruba o cadastro`.
  - `login: conta não confirmada com senha certa responde 403 com codigo EMAIL_NAO_CONFIRMADO`.
  - `login: conta não confirmada com senha errada responde 401 genérico`.
  - `confirmarEmail: token válido marca emailConfirmadoEm, limpa o hash e devolve accessToken`.
  - `confirmarEmail: token vencido ou desconhecido responde 400 "Link de confirmação inválido ou expirado."`.
  - `reenviarConfirmacao: e-mail inexistente devolve a mesma mensagem e não envia nada`.
  - `reenviarConfirmacao: conta já confirmada não envia`.
  - `reenviarConfirmacao: pedido com menos de 60 s do anterior não envia`.
  - Ajuste os testes antigos de `cadastrar`, que esperavam `accessToken`.
- [ ] **Step 2:** Rode `pnpm --filter festival-verao-back test -- users.service`. Esperado: os novos testes falham.
- [ ] **Step 3:** Implemente no `UsersService`: `cadastrar(dto): Promise<MensagemApi>`, `login` com a checagem nova (depois de validar a senha), `confirmarEmail(dto): Promise<AuthUsuarioResposta>`, `reenviarConfirmacao(dto): Promise<MensagemApi>`. Crie os DTOs e as rotas no controller. O hash do token usa o mesmo `crypto.createHash('sha256')` do reset; extraia um helper privado `gerarToken(): { cru: string; hash: string }` e use-o nos dois fluxos. Em `MailService`, crie `enviarConfirmacaoEmail` e extraia o transporte comum num método privado, sem mudar o comportamento de `enviarRecuperacaoSenha`.
- [ ] **Step 4:** Teste de controller: `POST /users/reenviar-confirmacao` e `POST /users/confirmar-email` delegam ao serviço. Teste de mail: `enviarConfirmacaoEmail` monta o link com `encodeURIComponent` e ignora o envio sem `SMTP_HOST`.
- [ ] **Step 5:** Rode `pnpm --filter festival-verao-back test`. Esperado: tudo verde.
- [ ] **Step 6:** Commit: `feat(conta): confirmação de e-mail no cadastro e no login`.

### Task 3: Perfil (`GET/PATCH /users/me`)

**Files:**
- Modify: `apps/backend/src/users/users.service.ts`, `users.controller.ts` e specs
- Create: `apps/backend/src/users/dtos/atualizar-perfil.dto.ts`

**Interfaces:**
- Consumes: Task 1, Task 2.
- Produces:
  - `GET /users/me` → `PerfilUsuario`, com `dataNascimento` em `AAAA-MM-DD` (UTC). Login e `confirmar-email` também devolvem `user: PerfilUsuario`.
  - `PATCH /users/me` body `AtualizarPerfilDto` com todos os campos opcionais: `nomeCompleto` (3–150, pelo menos 2 palavras), `telefone` (10 ou 11 dígitos depois de tirar a máscara; grava só dígitos), `cidade` (2–120), `genero` (`IsEnum(Genero)`). Devolve `PerfilUsuario`. Os campos `email`, `cpf` e `dataNascimento` são rejeitados pelo `forbidNonWhitelisted` do ValidationPipe; confira em `main.ts` e, se não estiver ligado, ligue para este DTO.
  - `UsersService.serializarPerfil(user): PerfilUsuario` (privado) substitui `serializarUsuario`.

- [ ] **Step 1: Testes que falham:** `buscarPerfil devolve telefone, cidade, gênero e data AAAA-MM-DD`; `atualizarPerfil grava só os campos enviados e devolve o perfil`; `atualizarPerfil guarda o telefone só com dígitos`; `atualizarPerfil com nome de uma palavra responde 400 "Informe nome e sobrenome."`.
- [ ] **Step 2:** Rode os testes. Esperado: FAIL.
- [ ] **Step 3:** Implemente `atualizarPerfil(userId: string, dto: AtualizarPerfilDto): Promise<PerfilUsuario>` e a rota `@Patch('me')` com `UserJwtGuard`.
- [ ] **Step 4:** Rode `pnpm --filter festival-verao-back test`. Esperado: verde.
- [ ] **Step 5:** Commit: `feat(conta): leitura e edição do perfil`.

### Task 4: Dependentes

**Files:**
- Create: `apps/backend/src/dependentes/dependentes.module.ts`, `dependentes.controller.ts`, `dependentes.service.ts`, `dependentes.service.spec.ts`, `dependentes.controller.spec.ts`, `dtos/salvar-dependente.dto.ts`
- Modify: `apps/backend/src/app.module.ts`

**Interfaces:**
- Consumes: Task 1; `UserJwtGuard`, `CurrentUser`, `validarCpf`/`limparCpf` (`common/utils/cpf.util`), `parseDataNascimentoUtc` (`common/utils/idade.util`), `ParseUuidPtPipe`, `StorageService.excluirArquivos`.
- Produces: rotas em `users/me/dependentes`, todas com `UserJwtGuard`:
  - `GET /` → `Dependente[]` ordenados por nome.
  - `POST /` body `SalvarDependenteDto { nomeCompleto, cpf, dataNascimento (AAAA-MM-DD), genero? }` → 201 `Dependente`.
  - `PATCH /:id` (mesmo DTO, todos opcionais) → `Dependente`.
  - `DELETE /:id` → 204. Apaga os `DocumentoPessoa` do dependente e os arquivos físicos.
  - `DependentesService.buscarDoResponsavel(responsavelId: string, id: string): Promise<DependenteRow>` (lança 404 "Dependente não encontrado."), usada também pela Task 5.
  - Regras: CPF válido; CPF diferente do CPF do próprio responsável ("Este CPF é o seu. Cadastre outra pessoa."); CPF repetido no mesmo responsável ⇒ 400 "Você já cadastrou um dependente com este CPF."; data de nascimento não pode ser futura; nome com pelo menos 2 palavras.

- [ ] **Step 1: Testes que falham** em `dependentes.service.spec.ts`: `cria dependente com CPF só com dígitos`; `recusa CPF inválido`; `recusa o CPF do próprio responsável`; `recusa CPF repetido do mesmo responsável (P2002 vira 400)`; `recusa data de nascimento futura`; `listar só traz os dependentes do responsável logado` (o `where` tem `responsavelId`); **`atualizar dependente de outra pessoa responde 404`**; **`remover dependente de outra pessoa responde 404 e não apaga nada`**; `remover apaga os documentos do dependente e os arquivos`.
- [ ] **Step 2:** Rode os testes. Esperado: FAIL.
- [ ] **Step 3:** Implemente o módulo. Toda consulta por id usa `where: { id, responsavelId }`.
- [ ] **Step 4:** Rode `pnpm --filter festival-verao-back test`. Esperado: verde.
- [ ] **Step 5:** Commit: `feat(conta): dependentes no perfil do responsável`.

### Task 5: Documentos do perfil

**Files:**
- Create: `apps/backend/src/documentos-pessoa/documentos-pessoa.module.ts`, `documentos-pessoa.controller.ts`, `documentos-pessoa.service.ts`, specs, `dtos/enviar-documento-pessoa.dto.ts`
- Create: `apps/backend/src/documentos-pessoa/tipos-documento.controller.ts`
- Modify: `apps/backend/src/app.module.ts`

**Interfaces:**
- Consumes: Task 1, Task 4 (`DependentesService.buscarDoResponsavel`), `StorageService` (`salvarArquivo`, `abrirStreamLeitura`, `excluirArquivos`, `getMaxUploadBytes`), o padrão de multipart do `DocumentosController` atual (`FileInterceptor('arquivo', { storage: memoryStorage(), limits: { fileSize } })`).
- Produces:
  - `GET /tipos-documento` (público) → `TipoDocumentoResumo[]` (ativos, por `ordem`).
  - `GET /users/me/documentos` → `DocumentosDoPerfil` (titular e cada dependente, `limiteBytes = storage.getMaxUploadBytes()`).
  - `PUT /users/me/documentos/:tipoSlug` multipart (`arquivo` + campo opcional `dependenteId` uuid) → `DocumentoPessoaResumo`. Só aceita tipo `reaproveitavel` e ativo; senão 400 "Este documento é enviado pela inscrição.". Se já existe documento daquele dono e tipo, substitui: status volta a `EM_ANALISE`, limpa motivo e avaliação, e apaga o arquivo antigo **depois** de gravar o novo. `nomeArquivo` = nome original sem caminho, com no máximo 150 caracteres e só `[\w.\- ]` (o resto vira `_`); se vier vazio, `documento.<ext>`.
  - `GET /users/me/documentos/:id/arquivo` → stream com `Content-Type` do documento, `Content-Disposition: inline; filename="<nomeArquivo>"` e `X-Content-Type-Options: nosniff`. Só o dono (titular ou responsável do dependente) consegue ler; os outros recebem 404.
  - `DocumentosPessoaService.donoChave(usuarioId: string, dependenteId?: string): string`.

- [ ] **Step 1: Testes que falham:** `listar traz tipos reaproveitáveis e uma entrada por pessoa, titular primeiro`; `enviar do titular grava donoChave "U:<id>" com status EM_ANALISE`; `enviar para dependente confere o dono via buscarDoResponsavel`; **`enviar para dependente de outra pessoa responde 404 e não salva arquivo`**; `enviar tipo não reaproveitável responde 400`; `reenviar substitui o documento, volta para EM_ANALISE e apaga o arquivo antigo`; `nomeArquivo tira caminho e caracteres estranhos`; **`abrir arquivo de documento de outra pessoa responde 404`**; `abrir arquivo de documento do próprio dependente funciona`.
- [ ] **Step 2:** Rode os testes. Esperado: FAIL.
- [ ] **Step 3:** Implemente o serviço e os dois controllers. O arquivo é salvo pelo `StorageService` (que já valida tamanho e tipo pelo conteúdo).
- [ ] **Step 4:** Rode `pnpm --filter festival-verao-back test`, depois `pnpm --filter festival-verao-back build`. Esperado: verde.
- [ ] **Step 5:** Commit: `feat(conta): documentos do perfil reaproveitáveis`.

### Task 6: Camada de API e sessão no front

**Files:**
- Create: `apps/frontend/src/lib/api/cliente.ts`, `cliente.test.ts`
- Create: `apps/frontend/src/lib/api/sessao.ts`
- Create: `apps/frontend/src/lib/api/conta.ts`, `conta.test.ts`
- Create: `apps/frontend/src/lib/api/admin.ts`
- Create: `apps/frontend/src/lib/destino.ts`, `destino.test.ts`
- Create: `apps/frontend/src/lib/formulario.ts`
- Create: `apps/frontend/src/proxy.ts`
- Create: `apps/frontend/.env.example` (`API_URL="http://localhost:3333/api"`)
- Modify: `apps/frontend/package.json` (dependência `server-only`)

**Interfaces:**
- Consumes: Task 1 (tipos), rotas das Tasks 2–5 e `POST /admin/auth/login`, `GET /admin/auth/me` (já existem).
- Produces:
  - `cliente.ts` (`import "server-only"`):
    `export class ErroApi extends Error { constructor(public status: number, message: string, public codigo?: string) }`;
    `export async function api<T>(caminho: `/${string}`, opcoes?: { metodo?: "GET"|"POST"|"PATCH"|"PUT"|"DELETE"; corpo?: unknown; token?: string }): Promise<T>`.
    URL = `process.env.API_URL` + caminho (lança `Error` claro se `API_URL` faltar); `cache: "no-store"`; `corpo` instância de `FormData` vai cru, o resto vai como JSON; `Authorization: Bearer` quando houver token; 204 ⇒ `undefined`; erro ⇒ `ErroApi(status, message (array juntado com " "), body.codigo)`; falha de rede ⇒ `ErroApi(503, "Não foi possível falar com o servidor. Tente de novo em instantes.")`.
  - `sessao.ts` (`import "server-only"`): `type TipoSessao = "usuario" | "admin"`; `gravarSessao(tipo, token): Promise<void>`, `lerToken(tipo): Promise<string | undefined>`, `limparSessao(tipo): Promise<void>`; nomes e validades como nas Global Constraints.
  - `conta.ts` (`import "server-only"`): `usuarioAtual(): Promise<PerfilUsuario | null>` (sem cookie ou 401 ⇒ `null`; outro erro é relançado); `exigirUsuario(): Promise<{ perfil: PerfilUsuario; token: string }>` (`redirect("/entrar")` se nulo); `buscarDependentes(token): Promise<Dependente[]>`; `buscarDocumentos(token): Promise<DocumentosDoPerfil>`.
  - `admin.ts`: `adminAtual(): Promise<AdminLogado | null>`, `exigirAdmin(): Promise<{ admin: AdminLogado; token: string }>` (`redirect("/admin/login")`).
  - `destino.ts`: `destinoSeguro(volta: string | null | undefined, padrao = "/minha-conta"): string`. Só aceita caminho que começa com `/` e não começa com `//` nem com `/\`; o resto vira `padrao`.
  - `formulario.ts`: `export interface EstadoFormulario { erro?: string; erros?: Record<string, string>; ok?: boolean; mensagem?: string; email?: string; naoConfirmado?: boolean }` e `export const estadoInicial: EstadoFormulario = {}`.
  - `proxy.ts`: `export function proxy(request: NextRequest)` com `matcher: ["/minha-conta/:path*", "/admin/:path*"]`. Sem cookie `sessao` em `/minha-conta*` ⇒ redireciona para `/entrar?volta=<pathname+search>`. Sem `sessao_admin` em `/admin*`, exceto `/admin/login`, ⇒ `/admin/login`. O proxy só olha se o cookie existe; quem valida é o back.

- [ ] **Step 1: Testes que falham** (Vitest, com `fetch` mockado via `vi.stubGlobal` e `server-only` mockado com `vi.mock("server-only", () => ({}))`):
  - `cliente.test.ts`: `monta a URL com API_URL e manda JSON`; `manda FormData sem content-type JSON`; `inclui Bearer quando há token`; `204 devolve undefined`; **`erro 413 vira ErroApi com status 413 e a mensagem da API`**; `message em array é juntada`; `preserva codigo EMAIL_NAO_CONFIRMADO`; `falha de rede vira ErroApi 503`.
  - `conta.test.ts` (mock de `./sessao` e `next/navigation`): `usuarioAtual sem cookie devolve null sem chamar a API`; **`usuarioAtual com 401 devolve null`**; `usuarioAtual com 500 relança`; `exigirUsuario sem usuário chama redirect("/entrar")`.
  - `destino.test.ts`: `"/minha-conta/dados"` ⇒ igual; **`"//mal.com"`, `"/\\mal.com"`, `"https://mal.com"`, `""`, `null` ⇒ `"/minha-conta"`**.
- [ ] **Step 2:** Rode `pnpm --filter frontend test`. Esperado: FAIL.
- [ ] **Step 3:** Implemente os arquivos. Confira na doc local a assinatura de `cookies()` (assíncrona) e do `proxy`.
- [ ] **Step 4:** Rode `pnpm --filter frontend test`. Esperado: verde.
- [ ] **Step 5:** Commit: `feat(front): camada de API, sessão em cookie e proxy das áreas logadas`.

### Task 7: Telas de acesso (entrar, criar conta, confirmar e-mail, senha)

**Files:**
- Create: `apps/frontend/src/app/(acesso)/acoes.ts` (`"use server"`)
- Modify: `apps/frontend/src/components/site/FormularioAcesso.tsx`
- Modify: `apps/frontend/src/app/(acesso)/entrar/page.tsx` (repassa `volta` de `searchParams`)
- Create: `apps/frontend/src/app/(acesso)/confirmar-email/page.tsx`, `esqueci-senha/page.tsx`, `redefinir-senha/page.tsx` e os componentes `src/components/site/acesso/ConfirmarEmail.tsx`, `FormularioEsqueciSenha.tsx`, `FormularioRedefinirSenha.tsx`
- Modify: `apps/frontend/src/lib/conta.ts`, `conta.test.ts`

**Interfaces:**
- Consumes: Task 6 (`api`, `ErroApi`, `gravarSessao`, `destinoSeguro`, `EstadoFormulario`), Task 2 (rotas e mensagens).
- Produces:
  - `lib/conta.ts`: `validarCpf(cpf: string): boolean` (dígitos verificadores, recusa repetidos); `dataBrParaIso(texto: string): string | null` (`dd/mm/aaaa` ⇒ `aaaa-mm-dd`, recusa data inexistente); `idadeEm(iso: string, hoje: Date): number`; `export interface DadosCadastro { nome; email; cpf; nascimento; senha }`; `validarCadastro(d: DadosCadastro, hoje = new Date()): Partial<Record<keyof DadosCadastro, string>>`, com mensagens "Informe nome e sobrenome.", "Informe um e-mail válido.", "Informe um CPF válido.", "Informe a data no formato dd/mm/aaaa.", "A conta é para maiores de 18 anos. Menores participam como dependentes." e "A senha precisa ter 8 caracteres ou mais, com letras e números.".
  - `acoes.ts`, todas `(estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>`:
    `entrar`: em 200, grava a sessão e faz `redirect(destinoSeguro(volta))`; em 403 com `EMAIL_NAO_CONFIRMADO`, devolve `{ naoConfirmado: true, email, erro }`.
    `criarConta`: valida com `validarCadastro`, depois exige o aceite dos termos ("Aceite os termos para continuar."), e devolve `{ ok: true, email }`.
    `reenviarConfirmacao`; `confirmarEmail`: grava a sessão e faz `redirect("/minha-conta")`; `esqueciSenha`: devolve `{ ok, mensagem }`; `redefinirSenha`: em sucesso, `redirect("/entrar?senha=redefinida")`.
    O `redirect()` fica **fora** do `try/catch`.
  - `FormularioAcesso`: `useActionState` com `entrar`/`criarConta`, campos com `name`, sem valores pré-preenchidos (sai o e-mail e a senha de exemplo), erros por campo ligados com `aria-describedby` (mesmo padrão do `FormularioDados`). A tela "Confira seu e-mail" mostra o e-mail digitado e troca "Já confirmei, entrar" por "Ir para o login" (volta à aba Entrar). "Reenviar e-mail" chama `reenviarConfirmacao`. Na aba Entrar, `naoConfirmado` mostra a mensagem com o botão "Reenviar link de confirmação". "Esqueci minha senha" vira link para `/esqueci-senha`. Com `?senha=redefinida`, aparece o aviso "Senha redefinida. Entre com a nova senha.".
  - `/confirmar-email?token=`: confirma ao clicar em "Confirmar meu e-mail" (formulário com o token num campo hidden, para que um prefetch não consuma o token), e mostra o erro com o link "Pedir outro link" (volta a `/entrar`).

- [ ] **Step 1: Testes que falham** em `conta.test.ts`: `validarCpf aceita 529.982.247-25 e recusa 111.111.111-11 e 529.982.247-26`; `dataBrParaIso converte 14/03/1996 e recusa 31/02/2000`; `validarCadastro recusa menor de 18 com a mensagem certa (usar hoje fixo)`; `validarCadastro recusa senha sem número`.
- [ ] **Step 2:** Rode `pnpm --filter frontend test`. Esperado: FAIL.
- [ ] **Step 3:** Implemente `lib/conta.ts`, `acoes.ts`, as páginas e os componentes, seguindo o visual atual do `(acesso)`.
- [ ] **Step 4:** Rode `pnpm --filter frontend test && pnpm --filter frontend build`. Esperado: verde e build sem erro de `cookies()` fora de Suspense.
- [ ] **Step 5:** Teste manual com o back no ar (`pnpm dev`): criar conta, ver a tela "Confira seu e-mail", entrar e receber o aviso de e-mail não confirmado. Para pegar o link sem SMTP, confirme direto no banco ou use um SMTP de teste local; anote o caminho usado no `docs/operacao.md` na Task 11.
- [ ] **Step 6:** Commit: `feat(front): login, cadastro, confirmação de e-mail e recuperação de senha reais`.

### Task 8: Cabeçalho e menu da conta com a pessoa logada

**Files:**
- Modify: `apps/frontend/src/components/site/Cabecalho.tsx`, `src/components/site/conta/MenuConta.tsx`, `src/components/site/conta/AbasConta.tsx`
- Create: `apps/frontend/src/components/site/conta/ContaNoCabecalho.tsx` (Server Component)
- Create: `apps/frontend/src/app/(site)/minha-conta/acoes.ts` (`"use server"`, começa com `sair`)
- Modify: `apps/frontend/src/app/(site)/layout.tsx`

**Interfaces:**
- Consumes: Task 6 (`usuarioAtual`, `limparSessao`).
- Produces:
  - `Cabecalho({ conta }: { conta: React.ReactNode })`: o `<header>` ganha `className="group/cab ..."` e `data-sobre-foto={sobreFoto}`. O slot `conta` entra onde hoje está `<MenuConta>`. Sai a linha "Conectado como … · trocar de conta" do menu do celular.
  - `MenuConta({ nome, email })`: sai a prop `sobreFoto`, e o visual sobre a foto passa a usar as variantes `group-data-[sobre-foto=true]/cab:` com as mesmas classes de hoje.
  - `ContaNoCabecalho()`: async, chama `usuarioAtual()`. Com usuário, mostra `<MenuConta nome email />`. Sem usuário, mostra o link "Entrar" para `/entrar` (mesma altura e as mesmas variantes sobre a foto).
  - O layout do site passa `conta={<Suspense fallback={<LinkEntrar />}><ContaNoCabecalho /></Suspense>}`. Exporte `LinkEntrar` do mesmo arquivo.
  - `sair(): Promise<void>`: limpa `sessao` e faz `redirect("/")`. "Sair" em `MenuConta` e `AbasConta` vira `<form action={sair}><button type="submit">` com o mesmo visual.

- [ ] **Step 1:** Implemente. Não há teste unitário: o comportamento fica coberto no e2e da Task 11.
- [ ] **Step 2:** Rode `pnpm --filter frontend build && pnpm --filter frontend lint`. Esperado: verde.
- [ ] **Step 3:** Commit: `feat(front): cabeçalho mostra a pessoa logada e sair encerra a sessão`.

### Task 9: Minha conta (visão geral, meus dados, dependentes)

**Files:**
- Modify: `apps/frontend/src/app/(site)/minha-conta/(abas)/layout.tsx`, `(abas)/page.tsx`, `(abas)/dados/page.tsx`
- Create: `apps/frontend/src/app/(site)/minha-conta/(abas)/dependentes/page.tsx`
- Modify: `apps/frontend/src/components/site/conta/FormularioDados.tsx`, `MenuConta.tsx` (`atalhosConta`)
- Create: `apps/frontend/src/components/site/conta/GestaoDependentes.tsx`
- Modify: `apps/frontend/src/app/(site)/minha-conta/acoes.ts`
- Modify: `apps/frontend/src/lib/conta.ts`, `conta.test.ts`

**Interfaces:**
- Consumes: Task 6 (`exigirUsuario`, `buscarDependentes`, `buscarDocumentos`, `api`), Task 7 (`validarCpf`, `dataBrParaIso`), rotas das Tasks 3 e 4.
- Produces:
  - `lib/conta.ts`: `DadosPessoais` passa a ser `{ nome; telefone; cidade; genero: Genero | "" }`, sem `email`. `validarDadosPessoais` perde a regra de e-mail. `rotuloGenero: Record<Genero, string>` = Feminino, Masculino, Outro, Prefiro não dizer. `formatarDataIso(iso): string` (`aaaa-mm-dd` ⇒ `dd/mm/aaaa`). `export interface DadosDependente { nome; cpf; nascimento; genero }` e `validarDependente(d): Partial<Record<keyof DadosDependente, string>>`, que recusa nome de uma palavra, CPF inválido e data inválida ou futura ("A data não pode ser no futuro.").
  - `acoes.ts`: `salvarDados(estado, dados): Promise<EstadoFormulario>` (`PATCH /users/me`, depois `revalidatePath("/minha-conta", "layout")`); `salvarDependente(estado, dados)` (POST, ou PATCH quando há o campo `id`); `removerDependente(id: string): Promise<EstadoFormulario>`.
  - Layout das abas: o cartão do perfil vira um componente async `CartaoPerfil` dentro de `<Suspense>`, com um esqueleto do mesmo tamanho como fallback, e lê `exigirUsuario()`. Sem cidade, a linha do pino some.
  - Visão geral: o bloco "Seus dados" e o cartão "Documentos" usam os dados reais (`buscarDocumentos`, contando só o titular e os dependentes). Inscrições, "próxima prova" e as pendências de inscrição **continuam fictícias** até a etapa 3. Marque com `// etapa 3: trocar pelos dados reais das inscrições`.
  - Meus dados: o e-mail entra no bloco somente leitura, junto com CPF e nascimento. Entra o `<select>` de gênero. O texto "não podem ser alterados aqui" passa a citar também o e-mail.
  - `atalhosConta` ganha `{ href: "/minha-conta/dependentes", rotulo: "Dependentes", icone: "pessoas" }` depois de "Meus documentos".
  - `GestaoDependentes({ dependentes }: { dependentes: Dependente[] })`: lista em cartões (nome, nascimento, CPF mascarado), com "Editar" e "Remover". "Remover" pede confirmação com um `<dialog>` nativo e avisa que os documentos do dependente também são apagados. O formulário de adicionar/editar usa `useActionState(salvarDependente)`. Estado vazio: "Cadastre aqui filhos ou outras pessoas por quem você responde. Assim você matricula e inscreve essas pessoas sem preencher tudo de novo."

- [ ] **Step 1: Testes que falham** em `conta.test.ts`: `validarDadosPessoais não pede mais e-mail`; `validarDependente recusa data futura`; `validarDependente aceita dados válidos`; `formatarDataIso converte 1996-03-14 em 14/03/1996`.
- [ ] **Step 2:** Rode `pnpm --filter frontend test`. Esperado: FAIL.
- [ ] **Step 3:** Implemente.
- [ ] **Step 4:** Rode `pnpm --filter frontend test && pnpm --filter frontend build`. Esperado: verde.
- [ ] **Step 5:** Commit: `feat(front): minha conta com dados reais e dependentes`.

### Task 10: Meus documentos com envio real

**Files:**
- Modify: `apps/frontend/src/app/(site)/minha-conta/(abas)/documentos/page.tsx`
- Modify: `apps/frontend/src/components/site/PainelDocumentos.tsx`
- Modify: `apps/frontend/src/app/(site)/minha-conta/acoes.ts`
- Create: `apps/frontend/src/app/arquivos/documentos/[id]/route.ts`
- Modify: `apps/frontend/next.config.ts`
- Modify: `apps/frontend/src/lib/tipos.ts` (`DocumentoParticipante`)

**Interfaces:**
- Consumes: Task 6 (`buscarDocumentos`, `api`, `lerToken`), Task 5 (rotas).
- Produces:
  - `DocumentoParticipante` ganha `exigido: boolean`, `pessoaId: string` e `tipoSlug: string`. Nesta etapa `exigido` é sempre `false`; ele passa a valer na etapa 3. O aviso "X documentos precisam de envio" conta só os `exigido` recusados ou pendentes.
  - A página converte `DocumentosDoPerfil` em uma seção por pessoa (título "Seus documentos" para o titular e "Documentos de <nome>" para cada dependente), cada uma com um `PainelDocumentos`. Tipo sem documento enviado aparece como `pendente`, com o rótulo "Não enviado" e sem cor de alerta. `inscricoes` = `[]` (etapa 3).
  - `enviarDocumento(estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario>`: lê `tipoSlug`, `dependenteId?` e `arquivo` e manda o `FormData` para `PUT /users/me/documentos/:tipoSlug`. O tamanho é checado antes do envio, contra `limiteBytes`, que chega num campo hidden e é sempre revalidado pelo back. Termina com `revalidatePath("/minha-conta", "layout")`. O erro da API aparece no aviso do painel.
  - `PainelDocumentos` deixa de simular o envio: cada linha tem um formulário com `useActionState(enviarDocumento)`, e o link do arquivo aponta para `/arquivos/documentos/<id>`. O texto lateral "PDF, JPG ou PNG com até 10 MB." passa a usar o limite real (`limiteBytes` formatado em MB, com vírgula) e cita também WEBP.
  - `route.ts` `GET`: pega o token com `lerToken("usuario")` (sem token, devolve 401). Repassa para `GET /users/me/documentos/${encodeURIComponent(id)}/arquivo` e devolve o corpo em stream com `Content-Type`, `Content-Disposition` e `X-Content-Type-Options` da API. Status de erro da API é repassado.
  - `next.config.ts`: `experimental.serverActions.bodySizeLimit` igual ao limite de upload mais uma folga de 1 MB (string `"11mb"` se o `.env.example` passar a 10 MB). Confira o nome da opção na doc local (`03-api-reference/05-config/01-next-config-js/serverActions.md`). Atualize `MAX_UPLOAD_SIZE_BYTES` no `.env.example` para `10485760`, que é o limite que o protótipo prometia.

- [ ] **Step 1:** Implemente.
- [ ] **Step 2:** Rode `pnpm --filter frontend build && pnpm --filter frontend lint`. Esperado: verde.
- [ ] **Step 3:** Teste manual: envie um PDF de 2 MB (aceito), um arquivo `.txt` renomeado para `.pdf` (mensagem "Formato de arquivo inválido…") e um arquivo de 12 MB (mensagem de limite, sem 413 do Next). Abra o arquivo enviado pelo link. Abra a URL `/arquivos/documentos/<id de outro usuário>` logado como você e confira que dá 404.
- [ ] **Step 4:** Commit: `feat(front): envio e consulta de documentos do perfil`.

### Task 11: Login do painel, e2e com o back real e documentação

**Files:**
- Modify: `apps/frontend/src/components/admin/FormularioLoginAdmin.tsx`, `src/app/admin/(painel)/layout.tsx`, `src/components/admin/BarraLateral.tsx`
- Create: `apps/frontend/src/app/admin/acoes.ts` (`entrarAdmin`, `sairAdmin`)
- Create: `apps/backend/prisma/seed-exemplo.ts` e o script `db:seed:exemplo` no `package.json` do back
- Create: `scripts/e2e-api.mjs`
- Modify: `apps/frontend/playwright.config.ts`
- Create: `apps/frontend/e2e/autenticacao.setup.ts`
- Modify: `apps/frontend/e2e/conta.spec.ts`, `admin.spec.ts`, `acessibilidade.spec.ts` e os outros specs que visitam áreas logadas
- Modify: `.gitignore` (`apps/frontend/e2e/.auth/`, `apps/backend/storage-e2e/`)
- Modify: `CLAUDE.md`, `.env.example`, `docs/roadmap.md`; Create: `docs/operacao.md`, se não existir

**Interfaces:**
- Consumes: Task 6 (`adminAtual`, `gravarSessao`, `limparSessao`, `destinoSeguro`), Task 7 (padrão de ações), Task 8 (`sair`).
- Produces:
  - `entrarAdmin`: `POST /admin/auth/login`, grava `sessao_admin` e faz `redirect("/admin")`. Em erro, mostra a mensagem da API. Saem do formulário os valores de exemplo, o checkbox "Manter conectado" e a nota "Protótipo…". "Esqueci a senha" vira o texto "Esqueceu a senha? Fale com a coordenação geral da Secretaria.".
  - No layout do painel, o usuário da `BarraLateral` vem de `adminAtual()` dentro de `<Suspense>`: `nome`, `iniciais` (primeira letra do primeiro e do último nome), `papel` ("Coordenação geral" para `ADMIN`, "Gestão de modalidade" para `GESTOR_MODALIDADE`) e `email`. Os contadores continuam fictícios até a etapa 5. O rodapé "Protótipo visual com dados fictícios…" muda para "Algumas telas do painel ainda usam dados de exemplo." `sairAdmin` limpa a sessão e faz `redirect("/admin/login")`.
  - `seed-exemplo.ts`: recusa rodar com `NODE_ENV=production`. Faz upsert da usuária confirmada Marina Costa (`marina.costa@email.com`, senha `festival2027`, CPF `52998224725`, nascimento `1996-03-14`, telefone `22998765432`, cidade Saquarema, gênero `FEMININO`) e do dependente "Theo Costa" (CPF `39053344705`, nascimento `2016-05-20`).
  - `scripts/e2e-api.mjs`: sobe o MySQL do docker-compose (reaproveita `scripts/dev-services.mjs`, se ele já fizer isso) e cria o banco `festival_verao_e2e`. Roda `prisma migrate reset --force --skip-seed`, `db:seed` e `db:seed:exemplo` com `DATABASE_URL` apontando para esse banco e envs fixas de teste (segredos JWT de teste com 32 caracteres ou mais, `ADMIN_INITIAL_EMAIL=carla.menezes@organizacao.exemplo`, `ADMIN_INITIAL_PASSWORD=painel2027`, `SMTP_HOST=""`, `PRIVATE_STORAGE_PATH=./storage-e2e`, `PORT=3334`, `FRONTEND_URL=http://localhost:3200`). Depois faz o build do back e o inicia.
  - `playwright.config.ts`: `webServer` vira lista: [API em `http://localhost:3334/api/health` via `node ../../scripts/e2e-api.mjs`, front com `API_URL=http://localhost:3334/api`]. Ganha o projeto `setup` (`autenticacao.setup.ts`), que entra como Marina e como Carla e salva `e2e/.auth/usuario.json` e `e2e/.auth/admin.json`. Os projetos `computador` e `celular` dependem de `setup`, e cada spec de área logada usa `test.use({ storageState: ... })`.
  - Novos e2e em `conta.spec.ts`: `sem sessão, /minha-conta manda para /entrar com volta`; `login leva de volta à página pedida`; `criar conta mostra "Confira seu e-mail"` (e-mail único por execução); `visão geral mostra a Marina com CPF 529.***.***-25`; `dependentes: adiciona, edita e remove`; `sair encerra a sessão`. Em `admin.spec.ts`: `login do painel com senha errada mostra o erro`; `login certo abre o painel com o nome da Carla`. Os testes antigos que dependiam dos valores pré-preenchidos são ajustados. O axe continua passando nas telas novas.
  - `CLAUDE.md`: atualize rotas (`/confirmar-email`, `/esqueci-senha`, `/redefinir-senha`, `/minha-conta/dependentes`, `/arquivos/documentos/[id]`), endpoints novos, variáveis (`API_URL` no front, `MAX_UPLOAD_SIZE_BYTES` 10 MB), o fluxo de e2e com back real e a frase sobre o parceiro (o back agora é mantido por nós). `docs/roadmap.md`: etapa 1 feita e as próximas. `docs/operacao.md`: como confirmar e-mail em dev sem SMTP.

- [ ] **Step 1:** Implemente o login do painel e o layout. Rode `pnpm --filter frontend build`. Esperado: verde.
- [ ] **Step 2:** Implemente `seed-exemplo.ts`, `scripts/e2e-api.mjs` e a nova config do Playwright. Rode `pnpm --filter frontend test:e2e -- --project=setup`. Esperado: os dois `storageState` são gerados.
- [ ] **Step 3:** Escreva os novos testes e2e e ajuste os antigos. Rode `pnpm --filter frontend test:e2e`. Esperado: tudo verde nos projetos `computador` e `celular`.
- [ ] **Step 4:** Atualize `CLAUDE.md`, `.env.example`, `docs/roadmap.md` e `docs/operacao.md`. Rode `git status` e confira que `e2e/.auth/`, `storage-e2e/` e nenhum `.env` entram no commit.
- [ ] **Step 5:** Verificação final na raiz: `pnpm build && pnpm test && pnpm lint && pnpm --filter frontend test`. Esperado: tudo verde. Se mexeu em dependências, rode `pnpm audit`.
- [ ] **Step 6:** Commit: `feat(painel): login real do painel, e2e com a API e documentação da etapa 1`.
