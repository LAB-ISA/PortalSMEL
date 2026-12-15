# Abertura com hora marcada: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a admin marca no painel a data e a hora em que as inscrições do evento abrem (e fecham); vale para todas as
modalidades e categorias do evento, e o site mostra "Abre em…" e libera o botão na hora certa, sem depender do cache.

**Architecture:** o evento ganha `inscricoesInicio`/`inscricoesFim`. A janela efetiva de cada categoria junta a do
evento com a da própria categoria (regra única no shared-types, usada pela API e pelo site). A API manda a janela
efetiva em cada categoria pública e a do evento no `Evento`. O site continua lendo o conteúdo em cache, mas recalcula a
situação no pedido (`new Date()` depois do `connection()`). O painel ganha os dois campos em Dados do evento.

**Tech Stack:** NestJS 11 + Prisma 6 + MySQL (Jest), Next.js 16 com `cacheComponents` (Vitest, Playwright), shared-types (tsc, sem DOM).

**Spec:** `docs/superpowers/specs/2026-12-15-preparacao-festival-design.md` (Parte 1).

## Global Constraints

- Branch `feat/abertura-hora-marcada`; commits sem nenhuma menção a Claude/IA.
- A abertura é **do evento inteiro** (decisão do usuário); nada de campo de abertura por modalidade ou categoria no painel.
- Horário sempre de Brasília (`America/Sao_Paulo`, UTC−03:00 fixo), independente do fuso de quem acessa.
- Vazio = sem limite daquele lado. Início depois do fim = 400.
- Quem decide é a API: o site só mostra; a inscrição fora da janela continua recusada no `InscricoesService`.
- Textos em pt-BR. Formato: `Abre em 20/12 às 9h` (minutos só quando não forem zero: `às 9h30`).
- shared-types compila sem DOM e sem Node: só `Date` e `Intl` (lib ES2022).
- Migration versionada (`pnpm --filter festival-verao-back exec prisma migrate dev --name abertura-inscricoes-evento`).
- Antes de concluir: `pnpm build && pnpm test && pnpm lint`, `pnpm --filter web test` e `pnpm --filter web test:e2e`.

## Review Focus

1. Evento com abertura no futuro e categoria sem data própria: a inscrição é recusada pela API e o site mostra
   "Abre em…" (testes nas Tasks 1, 2 e 4).
2. Janela do evento e da categoria juntas: abre no início mais tarde, fecha no fim mais cedo; o instante exato do início
   e do fim conta como aberto, igual à regra de hoje (teste na Task 1).
3. Campo `datetime-local` vazio no painel limpa a data (manda `null`), não vira "Invalid Date" (teste na Task 5).
4. Contador no navegador com abertura a mais de 24 h: não agenda `setTimeout`, só mostra o texto (teste na Task 4).
5. Situação vinda do cache como `em_breve` depois da hora da abertura: o site mostra aberta (teste na Task 3).

---

### Task 1: janela efetiva (shared-types) e colunas no evento

**Files:**
- Create: `packages/shared-types/src/janela-inscricao.ts` (exportar no `index.ts`)
- Modify: `apps/api/prisma/schema.prisma` (`Evento.inscricoesInicio DateTime? @map("inscricoes_inicio")`,
  `Evento.inscricoesFim DateTime? @map("inscricoes_fim")`) + migration
- Modify: `apps/api/src/common/utils/janela-inscricao.util.ts`
- Test: `apps/api/src/common/utils/janela-inscricao.util.spec.ts`

**Interfaces:**
- Produces (shared-types):
  - `interface JanelaInscricao { inscricoesAbertas: boolean; abreEm: string | null; fechaEm: string | null }` (ISO).
  - `janelaEfetiva(evento: { abreEm: string | null; fechaEm: string | null }, categoria: JanelaInscricao): JanelaInscricao`
    (início = o mais tarde dos dois não nulos; fim = o mais cedo dos dois não nulos; `inscricoesAbertas` da categoria).
  - `inscricaoAbertaAgora(janela: JanelaInscricao, agora: Date): boolean` (fecha se `agora < abreEm` ou `agora > fechaEm`).
- Produces (API): `estaComInscricoesEfetivamenteAbertas(categoria, agora, evento?: { inscricoesInicio: Date | null; inscricoesFim: Date | null })`
  passa a aceitar o evento (opcional para não quebrar quem não tem) e usa as duas funções acima.

- [ ] **Step 1: testes que falham** no spec do util:
  - só evento com início `2026-12-20T12:00:00Z`: às `11:59` fechado, às `12:00` aberto;
  - evento abre `12:00`, categoria abre `14:00` → às `13:00` fechado (vale o mais tarde);
  - evento fecha `2026-12-30T12:00Z`, categoria fecha `2026-12-31` → às `2026-12-30T12:00:00.001Z` fechado;
  - `inscricoesAbertas: false` fecha mesmo dentro da janela; sem datas em nenhum dos dois → aberto.
- [ ] **Step 2:** `pnpm --filter festival-verao-back test -- janela-inscricao` → FAIL (o util ainda não recebe o evento).
- [ ] **Step 3:** criar as funções no shared-types, adaptar o util, schema + migration; `pnpm --filter @festival-de-verao/shared-types build`.
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5: commit** `feat(inscricao): abertura e fechamento das inscrições no evento, janela efetiva no shared-types`.

### Task 2: API usa a janela do evento e expõe as datas

**Files:**
- Modify: `apps/api/src/inscricoes/inscricoes.service.ts` (`categoriaParaInscrever`: passar `categoria.modalidade.evento`)
- Modify: `apps/api/src/modalidades/modalidades.service.ts` (`mapearCategoria`: carregar o evento na consulta e passar)
- Modify: `apps/api/src/eventos/eventos.mapper.ts` (`EventoRow` e `mapEvento`/`mapModalidade`/`mapCategoria` recebem o
  evento; `situacaoModalidade`/`situacaoEvento` usam a janela efetiva; `inscricoesAte` considera o fim do evento),
  e as consultas do `eventos.service.ts` que alimentam o mapper (selecionar as colunas novas)
- Modify: `apps/api/src/eventos/dtos/editar-evento.dto.ts`, `apps/api/src/eventos/eventos.service.ts` (edição)
- Modify: `packages/shared-types/src/conteudo.ts`
- Test: `inscricoes.service.spec.ts`, `eventos.mapper.spec.ts`, `admin-eventos.spec.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `Categoria` pública ganha `abreEm: string | null`, `fechaEm: string | null` (janela **efetiva**) e `inscricoesAbertas: boolean`.
  - `Evento` público ganha `abreEm: string | null`, `fechaEm: string | null` (as do evento, para o painel preencher o
    formulário e o site mostrar no cabeçalho).
  - `PATCH /admin/eventos/:id` aceita `inscricoesInicio?: string | null`, `inscricoesFim?: string | null` (ISO 8601;
    `null` limpa; início depois do fim, considerando o valor já salvo do outro lado → 400 "O início das inscrições
    precisa ser antes do fim.").

- [ ] **Step 1: testes que falham:**
  - `inscricoes.service.spec`: categoria sem datas num evento com `inscricoesInicio` no futuro → `BadRequestException`
    "As inscrições desta categoria não estão abertas.";
  - `eventos.mapper.spec`: evento com início `2026-12-20T12:00:00.000Z` e categoria sem datas → `mapCategoria` devolve
    `abreEm: '2026-12-20T12:00:00.000Z'`; com `agora` antes, a modalidade fica `em_breve` e o evento `em_breve`;
    `Evento.abreEm` igual; `inscricoesAte` com fim do evento `2026-12-30T23:00:00Z` e nenhuma categoria com fim →
    `'2026-12-30'`;
  - `admin-eventos.spec`: PATCH com `inscricoesInicio: '2026-12-20T09:00:00-03:00'` grava `new Date('2026-12-20T12:00:00Z')`;
    `null` grava `null`; início depois do fim → 400.
- [ ] **Step 2:** `pnpm --filter festival-verao-back test -- inscricoes.service eventos admin-eventos` → FAIL.
- [ ] **Step 3:** implementar (as consultas que hoje incluem `evento` já trazem as colunas novas; onde não incluem,
  acrescentar `select` das duas colunas).
- [ ] **Step 4:** `pnpm --filter festival-verao-back test` inteiro → PASS.
- [ ] **Step 5: commit** `feat(api): inscrição respeita a abertura do evento; datas no conteúdo público e na edição do evento`.

### Task 3: situação calculada no pedido (site)

**Files:**
- Create: `apps/web/src/lib/abertura.ts`, `apps/web/src/lib/abertura.test.ts`
- Modify: `apps/web/src/lib/api/conteudo.ts`

**Interfaces:**
- Consumes: `inscricaoAbertaAgora`, `Categoria`/`Evento` da Task 2 (a `Categoria` já vem com a janela efetiva).
- Produces (em `src/lib/abertura.ts`):
  - `categoriaAbertaAgora(c: Categoria, agora: Date): boolean`
  - `situacaoDaModalidadeAgora(m: Modalidade, agora: Date): SituacaoModalidade`: `aberta` se alguma categoria está
    aberta; senão `encerrada` se `m.situacao === "encerrada"` ou todas têm `fechaEm` no passado; senão `em_breve`.
  - `modalidadeNoMomento(m: Modalidade, agora: Date): Modalidade` (cópia com a `situacao` recalculada).
  - `eventoNoMomento(e: Evento, agora: Date): Evento`: modalidades recalculadas; `situacao` fica `encerrado` se já era,
    senão `aberto` se alguma modalidade ficou `aberta`, senão `em_breve`.
  - `proximaAbertura(categorias: Categoria[], agora: Date): string | null`: o menor `abreEm` futuro entre as categorias
    com `inscricoesAbertas`.
  - `textoAbertura(iso: string): string` → `"Abre em 20/12 às 9h"` / `"às 9h30"`, em Brasília.

- [ ] **Step 1: testes que falham** em `abertura.test.ts`, com `agora = new Date("2026-12-20T11:59:00.000Z")`:
  - categoria com `abreEm: "2026-12-20T12:00:00.000Z"` → fechada; com `agora` = `12:00:00.000Z` → aberta;
  - modalidade com `situacao: "em_breve"` (cache) e uma categoria que já abriu → `aberta`;
  - modalidade com `situacao: "aberta"` (cache) e todas as categorias com `fechaEm` no passado → `encerrada`;
  - `inscricoesAbertas: false` com janela válida → fechada;
  - evento `encerrado` continua `encerrado`;
  - `proximaAbertura` ignora datas passadas e categorias com `inscricoesAbertas: false`;
  - `textoAbertura("2026-12-20T12:00:00.000Z")` → `"Abre em 20/12 às 9h"`; `"2026-12-20T12:30:00.000Z"` → `"Abre em 20/12 às 9h30"`.
- [ ] **Step 2:** `pnpm --filter web test -- abertura` → FAIL.
- [ ] **Step 3:** implementar. Em `conteudo.ts`, `buscarEventos`, `buscarEventoPorSlug` e `buscarModalidade` viram
  funções sem `"use cache"` que chamam versões internas em cache (`…EmCache`, sem export) e aplicam
  `eventoNoMomento`/`modalidadeNoMomento` com `new Date()`. Os nomes exportados não mudam.
- [ ] **Step 4:** `pnpm --filter web test` → PASS; `pnpm --filter web exec tsc --noEmit` limpo.
- [ ] **Step 5: commit** `feat(site): situação da inscrição calculada na hora do pedido, não no cache`.

### Task 4: site mostra "Abre em…" e libera na hora

**Files:**
- Create: `apps/web/src/components/site/ContagemAbertura.tsx` (client), `apps/web/src/lib/contagem-abertura.ts` + `.test.ts`
- Modify: `apps/web/src/app/(site)/eventos/[evento]/[modalidade]/page.tsx`, `CardModalidadeFestival.tsx`,
  `CardModalidade.tsx`, `components/site/eventos/CabecalhoEvento.tsx`, `apps/web/src/app/(site)/inscricao/[slug]/[categoria]/page.tsx`
- Test: `apps/web/e2e/festival.spec.ts` (ou spec novo `e2e/abertura.spec.ts`)

**Interfaces:**
- Consumes: Task 3.
- Produces: `msAteAbrir(abreEm: string, agora: number): number | null` (`null` se já passou ou se faltar mais de 24 h);
  `<ContagemAbertura abreEm={string} />` mostra `textoAbertura(abreEm)` e, quando `msAteAbrir` não é `null`, agenda
  `router.refresh()` para `ms + 1000`.

- [ ] **Step 1: testes que falham.**
  - `contagem-abertura.test.ts`: falta 1 h → `3_600_000`; já passou → `null`; falta 25 h → `null`.
  - e2e "evento com abertura marcada mostra quando abre" (só computador, porque mexe no banco de teste): antes do
    teste, a admin Carla salva pelo painel (ou pela API de teste com o token dela) a abertura da **Copa de Futsal 2026**
    do seed de exemplo para `2099-01-01T09:00`; a página do evento mostra `Abre em 01/01 às 9h`; no `afterAll`, limpa.
    Para a página de inscrição (só Festival), teste de unidade em vez de e2e: `categoriaAbertaAgora` decide o que a
    página mostra (já coberto na Task 3).
- [ ] **Step 2:** `pnpm --filter web test -- contagem` → FAIL.
- [ ] **Step 3:** implementar:
  - no cartão da categoria, o botão aparece só com `inscreve && categoriaAbertaAgora(c, agora)`; categoria ainda não
    aberta com `abreEm` mostra `<ContagemAbertura>`;
  - cards, topo da modalidade e `CabecalhoEvento`: onde hoje há só "Em breve", mostrar
    `textoAbertura(proximaAbertura(...))` quando houver;
  - página de inscrição: `categoriaAbertaAgora(cat, new Date())` no lugar de `modalidade.situacao === "aberta"`, e a
    contagem junto do "ainda não abriram" quando houver `abreEm`.
- [ ] **Step 4:** `pnpm --filter web test` → PASS; o e2e novo → PASS.
- [ ] **Step 5: commit** `feat(site): "Abre em" no evento e nas modalidades e botão liberado sozinho na hora`.

### Task 5: abertura em Dados do evento (painel)

**Files:**
- Create: `apps/web/src/lib/data-hora-brasilia.ts` + `.test.ts`
- Modify: `apps/web/src/app/admin/(painel)/acoes-conteudo.ts` (+ `acoes-conteudo.test.ts`),
  `apps/web/src/components/admin/FormularioDados.tsx` (tipo de campo `"dataHora"`),
  `apps/web/src/app/admin/(painel)/eventos/[evento]/dados/page.tsx`

**Interfaces:**
- Consumes: `PATCH /admin/eventos/:id` da Task 2; `Evento.abreEm`/`fechaEm`.
- Produces:
  - `dataHoraLocalParaISO(valor: string): string | null | "invalida"`: `""` → `null`; `"2026-12-20T09:00"` →
    `"2026-12-20T09:00:00-03:00"`; outra coisa → `"invalida"`.
  - `isoParaDataHoraLocal(iso: string | null): string`: `"2026-12-20T12:00:00.000Z"` → `"2026-12-20T09:00"`; `null` → `""`.
  - `salvarEvento` passa a ler os campos `abreEm` e `fechaEm` e mandar `inscricoesInicio`/`inscricoesFim`.

- [ ] **Step 1: testes que falham.** `data-hora-brasilia.test.ts` com os casos acima. `acoes-conteudo.test.ts`:
  `salvarEvento` com `abreEm: "2026-12-20T09:00"` e `fechaEm: ""` manda no corpo
  `inscricoesInicio: "2026-12-20T09:00:00-03:00", inscricoesFim: null`; `abreEm: "xx"` devolve o erro "Data e hora de
  abertura inválidas." sem chamar a API.
- [ ] **Step 2:** `pnpm --filter web test -- data-hora acoes-conteudo` → FAIL.
- [ ] **Step 3:** implementar. Em Dados do evento, depois de "Termina em": "Inscrições abrem em" e "Inscrições fecham
  em" (`<input type="datetime-local">`), ajuda "Horário de Brasília. Vale para todas as modalidades e categorias do
  evento. Vazio = sem limite.".
- [ ] **Step 4:** `pnpm --filter web test` → PASS; o e2e da Task 4 usa este formulário → PASS.
- [ ] **Step 5: commit** `feat(painel): data e hora de abertura e fechamento das inscrições em Dados do evento`.

### Task 6: documentação e verificação final

**Files:**
- Modify: `CLAUDE.md` (fora do git), `docs/operacao.md`, `docs/roadmap.md`, `docs/planejamento/05-passo-a-passo.md`,
  `docs/planejamento/README.md`

- [ ] **Step 1:** `docs/operacao.md`: "Abrir as inscrições num horário marcado" (Dados do evento, horário de Brasília,
  vale para o evento inteiro, o site libera sozinho, a API recusa antes da hora; as datas por categoria do seed
  continuam valendo junto). CLAUDE.md: colunas novas do evento, `PATCH /admin/eventos/:id` com as datas,
  `abreEm`/`fechaEm`/`inscricoesAbertas` na categoria, `abreEm`/`fechaEm` no evento, `src/lib/abertura.ts` e a situação
  calculada no pedido. Roadmap e planejamento: "Preparação para o Festival" com a parte 1 feita e as partes 2 e 3 a fazer.
- [ ] **Step 2:** `pnpm build && pnpm test && pnpm lint && pnpm --filter web test && pnpm --filter web test:e2e` → tudo verde.
- [ ] **Step 3: commit** `docs: abertura com hora marcada no roadmap, no planejamento e na operação`.
