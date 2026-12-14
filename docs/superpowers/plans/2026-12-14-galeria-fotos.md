# Galeria de fotos por evento — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Seção "Fotos" nas páginas dos eventos e dos resultados, com envio em lote pelo painel e link para o álbum completo.

**Architecture:** Tabela `fotos_galeria` (foto WebP 1920 px + miniatura WebP em `PUBLIC_STORAGE_PATH`, servidas pelo nginx como as capas) e `Evento.albumUrl`. Módulo Nest `galeria` com leitura pública e CRUD do painel (ownership no serviço). No front, leitura com `'use cache'` e tag `galeria`, componentes `GaleriaEvento`/`VisorFotos` reaproveitados nas páginas do evento, `/eventos/[evento]/fotos` e `/resultados/[evento]`, e a aba Fotos no painel com envio de uma foto por Server Action.

**Tech Stack:** NestJS 11, Prisma 6 + MySQL, sharp, Next.js 16 (App Router, `cacheComponents`), Tailwind 4, Jest, Vitest, Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-14-galeria-fotos-design.md`

## Global Constraints

- Código, mensagens e docs em pt-BR; migration versionada.
- Limite: **200 fotos por evento** (409 ao passar). Legenda até **160**. `albumUrl` até **300**, só `https://`.
- Miniatura WebP com **640 px** de largura; foto grande segue o `ImagensPublicasService` (1920 px, até 5 MB na entrada).
- Nome de arquivo sempre `UUID.webp` (nginx e `/arquivos/publicos/[nome]` não mudam).
- Gestor só nas modalidades que coordena; foto geral (sem modalidade) e `albumUrl` só admin. Fora do alcance = 404.
- Público: só evento publicado; foto de modalidade inativa não aparece.
- Nada busca a API no build (`await connection()`); tag de cache nova `galeria`.
- Alt: legenda; sem legenda, `Foto de <modalidade>` ou `Foto do <evento>`.
- Acessibilidade: axe sem problema sério; visor com Esc, setas e botões com nome.

## Review Focus

1. Gestor manda `modalidadeId` de outra modalidade no POST ou no PATCH (IDOR) → 404, nada gravado (teste na Task 2).
2. Falha no meio de um lote de 12 fotos → as outras seguem e a tela diz qual falhou (teste na Task 5, `resumoEnvio`).
3. 201ª foto do evento → 409 com mensagem clara, arquivo gravado é apagado (Task 2).
4. `albumUrl` com `javascript:` ou `http:` → 400 (Task 3).
5. Banco falha depois de salvar o arquivo → os dois arquivos são apagados (Task 2).

---

### Task 1: Dados, tipos e miniatura

**Files:**
- Modify: `apps/api/prisma/schema.prisma`; Create: `apps/api/prisma/migrations/20261231120000_galeria_fotos/migration.sql`
- Create: `packages/shared-types/src/galeria.ts`; Modify: `packages/shared-types/src/index.ts`, `packages/shared-types/src/historico.ts`
- Modify: `apps/api/src/common/storage/imagens-publicas.service.ts`, `apps/api/src/historico/historico.dto.ts`
- Test: `apps/api/src/common/storage/imagens-publicas.service.spec.ts`

**Interfaces:**
- Produces: modelo `FotoGaleria { id, eventoId, modalidadeId?, arquivo, miniatura, legenda?, enviadaPorId, createdAt }` (`@@map("fotos_galeria")`, índice em `eventoId, createdAt`, relações com `Evento`, `Modalidade`, `Admin`); `Evento.albumUrl String? @db.VarChar(300) @map("album_url")`.
- Produces (shared-types): `FotoGaleria { id; url; miniatura; legenda: string | null; alt; modalidadeSlug: string | null; modalidadeNome: string | null }`, `FotoGaleriaAdmin extends FotoGaleria { modalidadeId: string | null; criadaEm: string }`, `GaleriaEvento { albumUrl: string | null; fotos: FotoGaleria[] }`, `LIMITE_FOTOS_EVENTO = 200`, `LIMITE_LEGENDA_FOTO = 160`. `TIPOS_ACAO_ADMIN` ganha `foto_enviada` ("Foto enviada à galeria") e `foto_removida` ("Foto removida da galeria"); `AlvoAcaoAdmin` ganha `'foto'` (e `ALVOS` do `historico.dto.ts`).
- Produces: `ImagensPublicasService.salvarComMiniatura(buffer: Buffer): Promise<{ arquivo: string; miniatura: string }>` (mesma validação de `salvar`; se a miniatura falhar, apaga a grande).

- [ ] **Step 1:** Teste em `imagens-publicas.service.spec.ts`: "salvarComMiniatura grava a foto e uma miniatura de 640 px" — com um PNG 2000×1000 gerado pelo sharp, os dois nomes casam `/^[0-9a-f-]{36}\.webp$/`, são diferentes, e `sharp(miniatura).metadata()` dá `width: 640`; e "salvarComMiniatura recusa arquivo que não é imagem" (`BadRequestException`, nenhum arquivo na pasta).
- [ ] **Step 2:** `npx jest src/common/storage` (em `apps/api`) → FAIL (método não existe).
- [ ] **Step 3:** Implementar o método (refatorar a validação de `salvar` para um helper privado usado pelos dois), o schema, a migration (`prisma migrate dev --name galeria_fotos --create-only` e conferir o SQL), shared-types e histórico.
- [ ] **Step 4:** `pnpm --filter @festival-de-verao/shared-types build && npx jest src/common/storage src/historico` → PASS.
- [ ] **Step 5:** Commit `feat(api): dados da galeria de fotos e miniatura das imagens`.

### Task 2: Módulo `galeria` na API

**Files:**
- Create: `apps/api/src/galeria/galeria.module.ts`, `galeria.service.ts`, `galeria.controller.ts` (público), `admin-galeria.controller.ts`, `dtos/enviar-foto.dto.ts`, `dtos/editar-foto.dto.ts`
- Modify: `apps/api/src/app.module.ts`
- Test: `apps/api/src/galeria/galeria.service.spec.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces rotas: `GET /eventos/:slug/fotos?modalidade=` → `GaleriaEvento` (404 se o evento não existe ou não está publicado); `GET /admin/eventos/:id/fotos` → `{ albumUrl; fotos: FotoGaleriaAdmin[] }` (gestor vê só as das modalidades dele); `POST /admin/eventos/:id/fotos` (multipart `arquivo`, `modalidadeId?`, `legenda?`) → `FotoGaleriaAdmin` (201); `PATCH /admin/fotos-galeria/:id` (`legenda?: string | null`, `modalidadeId?: string | null`) → `FotoGaleriaAdmin`; `DELETE /admin/fotos-galeria/:id` → 204. Admin e `GESTOR_MODALIDADE` nas rotas; regra de alcance no serviço.
- Produces (serviço): `listarPublica(slug, modalidadeSlug?)`, `listarAdmin(eventoId, admin)`, `enviar(eventoId, arquivo, dto, admin)`, `editar(id, dto, admin)`, `remover(id, admin)`.

- [ ] **Step 1:** Testes (Prisma e `ImagensPublicasService` mockados, como em `modalidades`):
  - "público: evento não publicado dá 404"; "público: esconde foto de modalidade inativa e filtra por `?modalidade=`"; "alt usa a legenda; sem legenda, `Foto de Surf` / `Foto do Festival de Verão`"; "mais recentes primeiro" (`orderBy: { createdAt: 'desc' }`).
  - "gestor envia foto da modalidade dele"; "gestor com `modalidadeId` de outra modalidade → 404 e `salvarComMiniatura` não é chamado"; "gestor sem `modalidadeId` (foto geral) → 404"; "modalidade de outro evento → 400 `Modalidade não é deste evento.`".
  - "201ª foto → 409 `O evento já tem 200 fotos. Remova alguma antes de enviar mais.`".
  - "falha do banco ao criar apaga os dois arquivos".
  - "gestor não edita nem remove foto de outra modalidade (404)"; "gestor não move foto para outra modalidade (404)"; "remover apaga os dois arquivos e registra `foto_removida`"; "enviar registra `foto_enviada`".
- [ ] **Step 2:** `npx jest src/galeria` → FAIL.
- [ ] **Step 3:** Implementar. Legenda: `trim`, vazia vira `null`, `@MaxLength(160)`. Interceptor igual ao da capa da modalidade (`memoryStorage`, `files: 1`, `fileSize: LIMITE_FOTO_BYTES`).
- [ ] **Step 4:** `npx jest src/galeria` → PASS; `pnpm --filter festival-verao-back lint`.
- [ ] **Step 5:** Commit `feat(api): galeria de fotos do evento`.

### Task 3: Link do álbum completo

**Files:**
- Modify: `apps/api/src/eventos/dtos/editar-evento.dto.ts`, `apps/api/src/eventos/eventos.service.ts`
- Test: `apps/api/src/eventos/admin-eventos.spec.ts`

**Interfaces:**
- Produces: `PATCH /admin/eventos/:id` aceita `albumUrl?: string | null` (vazio vira `null`); só admin (o controlador `admin/eventos` já exige `ADMIN`; o gestor recebe 403). Sai em `GaleriaEvento.albumUrl` (Task 2).

- [ ] **Step 1:** Testes: "aceita `https://photos.app.goo.gl/abc`"; "recusa `http://…` e `javascript:alert(1)` com 400 `Use um link que comece com https://`"; "string vazia grava `null`"; "mais de 300 caracteres → 400".
- [ ] **Step 2:** `npx jest src/eventos` → FAIL.
- [ ] **Step 3:** `@ValidateIf(v => v.albumUrl)` + `@Matches(/^https:\/\/\S+$/)` + `@MaxLength(300)`; `Transform` de vazio para `null`.
- [ ] **Step 4:** `npx jest src/eventos` → PASS.
- [ ] **Step 5:** Commit `feat(api): link do álbum completo do evento`.

### Task 4: Galeria no site

**Files:**
- Create: `apps/web/src/lib/galeria.ts` (+ `galeria.test.ts`), `apps/web/src/components/site/galeria/GaleriaEvento.tsx`, `VisorFotos.tsx` (cliente), `FaixaFotos.tsx`, `apps/web/src/app/(site)/eventos/[evento]/fotos/page.tsx` (+ `loading.tsx`)
- Modify: `apps/web/src/lib/api/conteudo.ts`, `components/site/eventos/PaginaEvento.tsx`, `PaginaFestival.tsx`, `app/(site)/eventos/[evento]/page.tsx`, `app/(site)/resultados/[evento]/page.tsx`, `apps/web/src/app/sitemap.ts` (se listar as páginas do evento)

**Interfaces:**
- Consumes: `GET /eventos/:slug/fotos` (Task 2).
- Produces: `buscarGaleria(slug: string): Promise<GaleriaEvento | null>` (`'use cache'`, `cacheLife("minutes")`, `cacheTag("galeria")`); puras em `lib/galeria.ts`: `modalidadesDaGaleria(fotos): { slug: string; nome: string; total: number }[]` (ordem de nome, sem as fotos gerais), `fotosDaModalidade(fotos, slug | null): FotoGaleria[]` (null = todas), `amostra(fotos, n): FotoGaleria[]`.
- `GaleriaEvento` (servidor) recebe `{ evento: { slug; nome }, galeria: GaleriaEvento, limite?: number }`: título "Fotos", até 12 miniaturas que abrem o `VisorFotos`, link "Ver todas as fotos" quando há mais, botão "Álbum completo" (abre em nova aba, `rel="noopener"`) quando há `albumUrl`; não renderiza nada sem fotos e sem álbum.

- [ ] **Step 1:** Testes Vitest de `lib/galeria.ts`: "modalidadesDaGaleria conta por modalidade e ignora as gerais"; "fotosDaModalidade(null) devolve todas; com slug, só as dela"; "amostra corta em n sem mudar a ordem".
- [ ] **Step 2:** `pnpm --filter web test -- galeria` → FAIL.
- [ ] **Step 3:** Implementar as puras, `buscarGaleria`, os componentes e as páginas. `VisorFotos`: `<dialog>` com `showModal()`, foto grande (`url`) com o `alt`, contador "3 de 12", botões Anterior/Próxima/Fechar com `aria-label`, setas do teclado, Esc fecha (nativo). `/eventos/[evento]/fotos`: grade completa, filtro em links `?modalidade=` (com `aria-current` no ativo), `notFound()` sem evento. Páginas do evento e do Festival chamam `buscarGaleria` e põem a seção depois das modalidades (no Festival, dentro do tema). `/resultados/[evento]`: `FaixaFotos` com até 4 miniaturas por modalidade e link `/eventos/<slug>/fotos?modalidade=<slug>`.
- [ ] **Step 4:** `pnpm --filter web test && pnpm --filter web lint` → PASS.
- [ ] **Step 5:** Commit `feat(web): galeria de fotos nas páginas do evento e dos resultados`.

### Task 5: Aba Fotos no painel

**Files:**
- Create: `apps/web/src/app/admin/(painel)/eventos/[evento]/fotos/page.tsx`, `apps/web/src/app/admin/(painel)/acoes-galeria.ts`, `apps/web/src/components/admin/galeria/EnvioFotos.tsx` (cliente), `FotosEnviadas.tsx`, `apps/web/src/lib/envio-galeria.ts` (+ `envio-galeria.test.ts`)
- Modify: `apps/web/src/lib/admin.ts` (item `{ caminho: "/fotos", rotulo: "Fotos", icone: <ícone de foto existente> }` no grupo "Prova", depois de Resultados), `apps/web/src/lib/api/painel.ts`

**Interfaces:**
- Consumes: rotas do painel (Task 2), `PATCH /admin/eventos/:id` com `albumUrl` (Task 3), `reduzirFoto` (`src/lib/reduzir-foto.ts`).
- Produces: `listarFotosAdmin(token, eventoId)`; Server Actions `enviarFotoGaleria(eventoId, dados: FormData): Promise<{ ok: true } | { erro: string }>`, `editarFotoGaleria(id, { legenda, modalidadeId })`, `removerFotoGaleria(id)`, `salvarAlbumEvento(eventoId, albumUrl)` — todas chamam `updateTag("galeria")` + `refresh()`; puras: `resumoEnvio(resultados: ({ nome: string } & ({ ok: true } | { erro: string }))[]): string` e `textoProgresso(feitas: number, total: number): string`.

- [ ] **Step 1:** Testes Vitest: `textoProgresso(3, 12)` → `"Enviando 3 de 12…"`; `resumoEnvio` com 11 ok e 1 erro (`praia.jpg`, `"A foto passa de 5 MB."`) → `"11 fotos enviadas. 1 não foi: praia.jpg (A foto passa de 5 MB.)"`; todas ok → `"12 fotos enviadas."`; uma só → `"1 foto enviada."`.
- [ ] **Step 2:** `pnpm --filter web test -- envio-galeria` → FAIL.
- [ ] **Step 3:** Implementar. `EnvioFotos`: select de modalidade (o gestor só vê as dele; "Geral" só para admin), `input type=file multiple accept="image/jpeg,image/png,image/webp"`, legenda opcional para o lote, envia **uma por vez** em sequência (`reduzirFoto` antes), progresso com `aria-live="polite"`, resumo no fim; uma falha não para as outras. `FotosEnviadas`: grade com miniatura, legenda e modalidade editáveis, Remover com `confirm` em diálogo. Campo do álbum (só admin) na mesma página.
- [ ] **Step 4:** `pnpm --filter web test && pnpm --filter web lint` → PASS.
- [ ] **Step 5:** Commit `feat(web): aba Fotos do evento no painel`.

### Task 6: Teste de tela e documentação

**Files:**
- Create: `apps/web/e2e/galeria.spec.ts`, `apps/web/e2e/fixtures/foto.jpg` (pequena, gerada; sem pessoas)
- Modify: `CLAUDE.md` (endpoints, rotas, tag `galeria`), `docs/operacao.md` (seção "Galeria de fotos": como enviar, limite de 200, álbum completo, "pediram para tirar uma foto"), `docs/roadmap.md` (feito)

- [ ] **Step 1:** `galeria.spec.ts` (só computador, sessão da Carla): abre `/admin/eventos/<festival>/fotos`, envia 2 fotos na modalidade surf com legenda "Teste galeria e2e", vê "2 fotos enviadas."; abre a página do Festival e vê a seção Fotos com a legenda como alt; abre o visor, `ArrowRight` troca para "2 de 2", Esc fecha; `/eventos/<festival>/fotos?modalidade=surf` mostra as 2; checagem do axe na página de fotos; no fim remove as 2 pelo painel.
- [ ] **Step 2:** `pnpm --filter web test:e2e -- galeria` → PASS (computador), celular pulado.
- [ ] **Step 3:** Docs.
- [ ] **Step 4:** `pnpm build && pnpm test && pnpm lint` → exit 0.
- [ ] **Step 5:** Commit `feat: galeria de fotos (teste de tela e docs)`.
