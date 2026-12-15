# Abertura com hora marcada: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a inscrição de cada categoria abre e fecha sozinha na data e hora marcadas no painel, e o site mostra "Abre em…"
e libera o botão na hora certa, sem depender do cache.

**Architecture:** a regra "categoria aberta agora" vai para o shared-types (API e site usam a mesma). A API passa a mandar
`abreEm`, `fechaEm` e `inscricoesAbertas` em cada categoria pública. O site continua lendo o conteúdo em cache, mas
recalcula a situação de evento, modalidade e categoria no pedido (`new Date()` depois do `connection()`). O painel ganha
os campos de abertura por categoria e um formulário que aplica a mesma abertura à modalidade inteira (endpoint novo,
uma transação).

**Tech Stack:** NestJS 11 + Prisma 6 (Jest), Next.js 16 com `cacheComponents` (Vitest, Playwright), shared-types (tsc, sem DOM).

**Spec:** `docs/superpowers/specs/2026-12-15-preparacao-festival-design.md` (Parte 1).

## Global Constraints

- Branch `feat/abertura-hora-marcada`; commits sem nenhuma menção a Claude/IA.
- Horário sempre de Brasília (`America/Sao_Paulo`, UTC−03:00 fixo, sem horário de verão desde 2019), independente do
  fuso do computador de quem acessa.
- Vazio = sem restrição daquele lado (como hoje). Início depois do fim = erro (a API já valida com
  `validarJanelaInscricoes`).
- Quem decide é a API: o site só mostra; a inscrição fora da janela continua recusada no `InscricoesService`.
- Textos em pt-BR. Formato: `Abre em 20/12 às 9h` (minutos só quando não forem zero: `às 9h30`).
- shared-types compila sem DOM e sem Node: só `Date` e `Intl` (lib ES2022).
- Antes de concluir: `pnpm build && pnpm test && pnpm lint`, `pnpm --filter web test` e `pnpm --filter web test:e2e`.

## Review Focus

1. Categoria com `abreEm` no futuro dentro de uma modalidade já aberta: o cartão dela mostra "Abre em…" e não o botão;
   `/inscricao/[slug]/[categoria]` dela mostra "ainda não abriram" (teste na Task 4 e na Task 6).
2. O instante exato da abertura (`agora === abreEm`) conta como aberto, e o do fim (`agora === fechaEm`) também, igual à
   API de hoje (`<` início fecha, `>` fim fecha) (teste na Task 1).
3. Valor de `datetime-local` vazio no painel limpa a data (manda `null`), não vira "Invalid Date" (teste na Task 5).
4. Contador no navegador com abertura a mais de 24 h: não agenda `setTimeout` (o limite do navegador é ~24,8 dias e
   não faz sentido deixar a página aberta tanto tempo); só mostra o texto (teste na Task 4).
5. Gestor tentando aplicar a abertura numa modalidade que não é dele recebe 404, como nas outras rotas (teste na Task 2).

---

### Task 1: regra única da janela e datas na categoria pública

**Files:**
- Create: `packages/shared-types/src/janela-inscricao.ts` (exportar no `index.ts`)
- Modify: `packages/shared-types/src/conteudo.ts` (interface `Categoria`)
- Modify: `apps/api/src/common/utils/janela-inscricao.util.ts` (delegar à regra do shared-types)
- Modify: `apps/api/src/eventos/eventos.mapper.ts` (`mapCategoria`)
- Test: `apps/api/src/common/utils/janela-inscricao.util.spec.ts`, `apps/api/src/eventos/eventos.mapper.spec.ts`

**Interfaces:**
- Produces:
  - `interface JanelaInscricao { inscricoesAbertas: boolean; abreEm: string | null; fechaEm: string | null }` (ISO).
  - `inscricaoAbertaAgora(janela: JanelaInscricao, agora: Date): boolean`.
  - `Categoria` ganha `abreEm: string | null`, `fechaEm: string | null`, `inscricoesAbertas: boolean`.

- [ ] **Step 1: testes que falham.** No spec do util, um caso novo: `agora` igual ao início → aberto; igual ao fim →
  aberto; 1 ms antes do início → fechado (já deve passar com o util atual; os que falham são os do mapper). No spec do
  mapper: `mapCategoria` de uma linha com `inscricoesInicio: new Date('2026-12-20T12:00:00.000Z')`,
  `inscricoesFim: null`, `inscricoesAbertas: false` devolve
  `{ abreEm: '2026-12-20T12:00:00.000Z', fechaEm: null, inscricoesAbertas: false }` (com `expect.objectContaining`).
- [ ] **Step 2:** `pnpm --filter festival-verao-back test -- eventos.mapper janela-inscricao` → FAIL nos campos novos.
- [ ] **Step 3:** criar `inscricaoAbertaAgora` no shared-types com a mesma regra do util atual; o util da API passa a
  converter as `Date` em ISO e chamar a do shared-types (assinatura do util não muda, quem usa não muda).
  `mapCategoria` preenche os três campos (`toISOString()` ou `null`). Rodar `pnpm --filter @festival-de-verao/shared-types build`.
- [ ] **Step 4:** o mesmo comando → PASS; `pnpm --filter festival-verao-back test` inteiro → PASS.
- [ ] **Step 5: commit** `feat(inscricao): categoria pública com abertura e fechamento, regra da janela no shared-types`.

### Task 2: aplicar a abertura à modalidade inteira (API)

**Files:**
- Create: `apps/api/src/modalidades/dtos/abertura-modalidade.dto.ts`
- Modify: `apps/api/src/modalidades/modalidades.service.ts`, `apps/api/src/modalidades/admin-modalidades.controller.ts`
- Test: `apps/api/src/modalidades/modalidades.service.spec.ts`, `apps/api/src/modalidades/admin-modalidades.controller.spec.ts`

**Interfaces:**
- Produces: `PATCH /api/admin/modalidades/:id/abertura` com corpo
  `{ inscricoesInicio: string | null; inscricoesFim: string | null }` (ISO 8601 ou `null`, os dois obrigatórios no
  corpo), admin e gestor da modalidade; devolve `{ categorias: number }` (quantas mudaram).
  Serviço: `aplicarAbertura(id: string, dto: AberturaModalidadeDto, admin: AdminAutenticado): Promise<{ categorias: number }>`.

- [ ] **Step 1: testes que falham** (serviço):
  - admin aplica `2026-12-20T12:00:00.000Z` / `null` → `prisma.categoria.updateMany` com
    `{ where: { modalidadeId: id }, data: { inscricoesInicio: new Date(...), inscricoesFim: null } }` e devolve a contagem;
  - gestor de outra modalidade (`podeGerir` falso) → `NotFoundException`;
  - início depois do fim → `BadRequestException` (reusar `validarJanelaInscricoes`);
  - data inválida → `BadRequestException` (reusar `parseDataOpcional`).
  Controller: a rota existe com `@AdminRoles(ADMIN, GESTOR_MODALIDADE)` e repassa ao serviço.
- [ ] **Step 2:** `pnpm --filter festival-verao-back test -- modalidades` → FAIL.
- [ ] **Step 3:** DTO com class-validator (mesma validação de data das DTOs de categoria, aceitando `null`); método no
  serviço com a checagem de alcance pelo `coordenadorId` da modalidade; rota no controller.
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5: commit** `feat(painel): aplicar a mesma abertura a todas as categorias da modalidade`.

### Task 3: situação calculada no pedido (site)

**Files:**
- Create: `apps/web/src/lib/abertura.ts`, `apps/web/src/lib/abertura.test.ts`
- Modify: `apps/web/src/lib/api/conteudo.ts`

**Interfaces:**
- Consumes: `inscricaoAbertaAgora`, `Categoria` da Task 1.
- Produces (em `src/lib/abertura.ts`):
  - `categoriaAbertaAgora(c: Categoria, agora: Date): boolean`
  - `situacaoDaModalidadeAgora(m: Modalidade, agora: Date): SituacaoModalidade`: `aberta` se alguma categoria está
    aberta; senão `encerrada` se `m.situacao === "encerrada"` ou todas têm `fechaEm` no passado; senão `em_breve`.
  - `modalidadeNoMomento(m: Modalidade, agora: Date): Modalidade` (cópia com a `situacao` recalculada).
  - `eventoNoMomento(e: Evento, agora: Date): Evento`: modalidades recalculadas; `situacao` fica `encerrado` se já era,
    senão `aberto` se alguma modalidade ficou `aberta`, senão `em_breve`.
  - `proximaAbertura(categorias: Categoria[], agora: Date): string | null`: o menor `abreEm` futuro entre as categorias
    com `inscricoesAbertas`.
  - `textoAbertura(iso: string): string` → `"Abre em 20/12 às 9h"`; `"às 9h30"` com minutos; data e hora em Brasília.
  - Ruling registrado: a spec previa `Modalidade.abreEm` vindo da API; aqui é calculado no site por
    `proximaAbertura`, porque depende do `agora` e a API em cache não sabe o instante do pedido.

- [ ] **Step 1: testes que falham** em `abertura.test.ts`, com `agora = new Date("2026-12-20T11:59:00.000Z")`:
  - categoria com `abreEm: "2026-12-20T12:00:00.000Z"` → fechada; com `agora` = `12:00:00.000Z` → aberta;
  - modalidade com `situacao: "em_breve"` (vinda do cache) e uma categoria que abriu → `aberta`;
  - modalidade com `situacao: "aberta"` (cache) cujas categorias têm `fechaEm` no passado → `encerrada`;
  - `inscricoesAbertas: false` com janela válida → fechada;
  - evento `encerrado` continua `encerrado` mesmo com categoria aberta;
  - `proximaAbertura` ignora datas passadas e categorias com `inscricoesAbertas: false`;
  - `textoAbertura("2026-12-20T12:00:00.000Z")` → `"Abre em 20/12 às 9h"`; `"2026-12-20T12:30:00.000Z"` →
    `"Abre em 20/12 às 9h30"`; com `process.env.TZ` diferente o texto não muda (usar `Intl` com `timeZone`).
- [ ] **Step 2:** `pnpm --filter web test -- abertura` → FAIL.
- [ ] **Step 3:** implementar. Em `conteudo.ts`, renomear `buscarEventos`, `buscarEventoPorSlug` e `buscarModalidade`
  para versões internas em cache (`…EmCache`, sem export) e exportar os nomes atuais como funções sem `"use cache"` que
  chamam a interna e aplicam `eventoNoMomento`/`modalidadeNoMomento` com `new Date()`. Quem chama não muda.
- [ ] **Step 4:** `pnpm --filter web test` → PASS; `pnpm --filter web exec tsc --noEmit` limpo.
- [ ] **Step 5: commit** `feat(site): situação da inscrição calculada na hora do pedido, não no cache`.

### Task 4: site mostra "Abre em…" e libera na hora

**Files:**
- Create: `apps/web/src/components/site/ContagemAbertura.tsx` (client), `apps/web/src/lib/contagem-abertura.ts` +
  `.test.ts` (função pura do agendamento)
- Modify: `apps/web/src/app/(site)/eventos/[evento]/[modalidade]/page.tsx` (cartão da categoria e topo),
  `apps/web/src/components/site/CardModalidadeFestival.tsx`, `apps/web/src/components/site/CardModalidade.tsx`,
  `apps/web/src/app/(site)/inscricao/[slug]/[categoria]/page.tsx`
- Modify: `apps/api/prisma/seed-exemplo.ts` (categoria de exemplo com abertura futura)
- Test: `apps/web/e2e/festival.spec.ts`

**Interfaces:**
- Consumes: Task 3.
- Produces: `msAteAbrir(abreEm: string, agora: number): number | null` (`null` se já passou ou se faltar mais de 24 h);
  `<ContagemAbertura abreEm={string} />` mostra `textoAbertura(abreEm)` e, quando `msAteAbrir` não é `null`, agenda
  `router.refresh()` para `ms + 1000`.
  Seed de exemplo: `CATEGORIA_ABRE_DEPOIS = { slug: 'exemplo-abre-depois', nome: 'Exemplo: abre depois' }` no surf do
  Festival, com `inscricoesInicio: new Date('2099-01-01T12:00:00.000Z')`, criada só se não existir (como a lotada).

- [ ] **Step 1: testes que falham.**
  - `contagem-abertura.test.ts`: falta 1 h → `3_600_000`; já passou → `null`; falta 25 h → `null`.
  - e2e (computador e celular) "categoria com abertura marcada mostra quando abre": na página do surf, o cartão
    "Exemplo: abre depois" tem o texto `Abre em 01/01 às 9h` e não tem o link de inscrição; abrir
    `/inscricao/surf/<id dessa categoria>` (logado como Marina, `test.use({ storageState })`) mostra
    "Inscrições ainda não abriram".
- [ ] **Step 2:** `pnpm --filter web test -- contagem` → FAIL; e2e só depois do seed (Step 3).
- [ ] **Step 3:** implementar:
  - no cartão da categoria, o botão de inscrição aparece só com `inscreve && categoriaAbertaAgora(c, agora)`; categoria
    com `abreEm` futuro mostra `<ContagemAbertura>`; `agora` é um `new Date()` da página (já depois do `connection()`);
  - nos cards e no topo da modalidade, onde hoje está só "Em breve", mostrar `textoAbertura(proximaAbertura(...))`
    quando houver;
  - a página de inscrição usa `categoriaAbertaAgora(cat, new Date())` no lugar de `modalidade.situacao === "aberta"`
    e, se ainda não abriu e houver `abreEm`, mostra a contagem junto do "ainda não abriram";
  - seed de exemplo com a categoria nova.
- [ ] **Step 4:** `pnpm --filter web test` → PASS; `pnpm --filter web test:e2e e2e/festival.spec.ts` → PASS.
- [ ] **Step 5: commit** `feat(site): "Abre em" nas categorias e botão liberado sozinho na hora da abertura`.

### Task 5: abertura no painel

**Files:**
- Create: `apps/web/src/lib/data-hora-brasilia.ts` + `.test.ts`
- Modify: `apps/web/src/app/admin/(painel)/acoes-conteudo.ts` (+ `acoes-conteudo.test.ts`),
  `apps/web/src/components/admin/EditorCategorias.tsx`
- Test: `apps/web/e2e/` spec do painel de categorias que já existir (ou `painel.spec.ts`)

**Interfaces:**
- Consumes: `PATCH /admin/categorias/:id` (já aceita `inscricoesInicio`/`inscricoesFim`), rota da Task 2.
- Produces:
  - `dataHoraLocalParaISO(valor: string): string | null | "invalida"`: `""` → `null`; `"2026-12-20T09:00"` →
    `"2026-12-20T09:00:00-03:00"`; qualquer outra coisa → `"invalida"`.
  - `isoParaDataHoraLocal(iso: string | null): string`: `"2026-12-20T12:00:00.000Z"` → `"2026-12-20T09:00"`; `null` → `""`.
  - Server Actions `salvarAberturaCategoria(estado, form)` (campos `id`, `abreEm`, `fechaEm`) e
    `salvarAberturaModalidade(estado, form)` (campos `modalidadeId`, `abreEm`, `fechaEm`); ambas terminam com
    `concluir(["eventos"], …)`; mensagens "Abertura salva." e "Abertura aplicada a N categorias.".

- [ ] **Step 1: testes que falham.** `data-hora-brasilia.test.ts` com os casos acima (inclusive com `TZ` diferente).
  `acoes-conteudo.test.ts`: `salvarAberturaCategoria` com `abreEm: "2026-12-20T09:00"`, `fechaEm: ""` chama
  `api("/admin/categorias/<uuid>", { metodo: "PATCH", corpo: { inscricoesInicio: "2026-12-20T09:00:00-03:00",
  inscricoesFim: null } })` e `updateTag("eventos")`; valor inválido devolve erro sem chamar a API;
  `salvarAberturaModalidade` chama `PATCH /admin/modalidades/<uuid>/abertura`.
- [ ] **Step 2:** `pnpm --filter web test -- data-hora acoes-conteudo` → FAIL.
- [ ] **Step 3:** implementar as funções e as ações; no `EditorCategorias`:
  - no topo, um formulário "Abertura das inscrições (todas as categorias)" com "Abre em" e "Fecha em"
    (`<input type="datetime-local">`, rótulos visíveis, ajuda "Horário de Brasília. Vazio = sem limite.") e
    confirmação antes de aplicar ("Aplicar a mesma abertura às N categorias?");
  - em cada cartão, um bloco "Abertura" com os dois campos preenchidos por `isoParaDataHoraLocal` e "Salvar abertura".
- [ ] **Step 4:** `pnpm --filter web test` → PASS; e2e do painel: a admin Carla aplica uma abertura futura numa
  modalidade de exemplo, o site mostra "Abre em…", e depois limpa (os dois campos vazios) para não afetar os outros
  testes → PASS.
- [ ] **Step 5: commit** `feat(painel): campos de abertura e fechamento das inscrições por categoria e por modalidade`.

### Task 6: documentação e verificação final

**Files:**
- Modify: `CLAUDE.md` (fora do git), `docs/operacao.md`, `docs/roadmap.md`, `docs/planejamento/05-passo-a-passo.md`,
  `docs/planejamento/README.md`

- [ ] **Step 1:** `docs/operacao.md`: seção "Abrir as inscrições num horário marcado" (onde fica no painel, horário de
  Brasília, o site libera sozinho, a API recusa antes da hora). CLAUDE.md: endpoint `PATCH /admin/modalidades/:id/abertura`,
  campos `abreEm`/`fechaEm`/`inscricoesAbertas` da categoria pública, `src/lib/abertura.ts` e a situação calculada no pedido.
  Roadmap e planejamento: item novo "Preparação para o Festival" com a parte 1 feita e as partes 2 e 3 a fazer.
- [ ] **Step 2:** `pnpm build && pnpm test && pnpm lint && pnpm --filter web test && pnpm --filter web test:e2e` → tudo verde.
- [ ] **Step 3: commit** `docs: abertura com hora marcada no roadmap, no planejamento e na operação`.
