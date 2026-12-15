# Histórico do atleta: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aba "Meu histórico" na Minha conta com as participações confirmadas da pessoa e dos dependentes, com presença,
colocação e certificado, e a ligação colocação → inscrição gravada ao salvar o resultado.

**Architecture:** Cada item de `Resultado.classificacao` (JSON) ganha `inscricaoId?`, preenchido só pelo servidor ao
salvar (manual e chaveamento) por uma função única, `ligarClassificacao`. O público nunca vê o id; o painel vê só
`ligado` e a lista `inscritos`. Novo módulo `historico-atleta` com `GET /users/me/historico`; nova aba no front.

**Tech Stack:** NestJS 11 + Prisma 6 (MySQL), Next.js 16 (App Router, Server Components), shared-types, Jest, Vitest,
Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-historico-atleta-design.md`

## Global Constraints

- Ligação só entre inscrições `CONFIRMADA` da mesma categoria; comparação com `chave()` de `resultados.ts` (trim +
  `toLocaleLowerCase("pt-BR")`).
- Nome de exibição repetido na categoria: não liga por nome.
- `inscricaoId` nunca sai em `GET /resultados` nem no `GET /admin/resultados`.
- O cliente nunca manda `inscricaoId` nem `ligado` (o `ValidationPipe` tem `forbidNonWhitelisted: true`: o front tira
  esses campos antes de salvar).
- Histórico: só inscrições `CONFIRMADA`; integrante com `userId` = usuário do token ou `dependenteId` de um dependente
  dele. Filtro sempre no serviço.
- Colocação só de resultado `publicado`.
- Ano = `getUTCFullYear()` da `Evento.dataInicio`.
- Textos em pt-BR; nada de "Festival" na aba (é do portal).

## Review Focus

- Resultado publicado e depois despublicado: a colocação some do histórico (teste em Task 4).
- Integrante que é dependente de outra conta na mesma inscrição: não aparece no meu histórico (teste em Task 4).
- Salvar o resultado de novo depois de uma inscrição ser cancelada: o item perde o `inscricaoId` (teste em Task 2).
- Editor do painel reabre um resultado com itens ligados e salva sem mexer: o pedido não leva `ligado`/`inscricaoId`
  e não dá 400 (teste em Task 3).
- Mesma pessoa em duas inscrições de categorias diferentes no mesmo evento: duas linhas, cada uma com a sua colocação
  (teste em Task 4).

---

### Task 1: Tipos e nome de exibição (shared-types)

**Files:**
- Modify: `packages/shared-types/src/conteudo.ts` (tipo `Resultado`)
- Modify: `packages/shared-types/src/resultados.ts` (exportar `chaveNome`, nova `nomeNaClassificacao`)
- Create: `packages/shared-types/src/historico-atleta.ts` (+ export no `index.ts`)
- Test: `apps/web/src/lib/resultados.test.ts` (o pacote não tem testes próprios; as funções de `resultados.ts` são testadas aqui)

**Interfaces:**
- Produces:
  - `Colocacao = { posicao: number; nome: string; inscricaoId?: string; ligado?: boolean }`;
    `Resultado.classificacao: Colocacao[]`; `Resultado.inscritos?: string[]` (só no painel).
  - `chaveNome(nome: string): string` (a `chave` atual, exportada com esse nome).
  - `nomeNaClassificacao(i: { nomeEquipe: string | null; integrantes: { nomeCompleto: string; ordem: number }[] }): string`
    — `nomeEquipe` aparado se não vazio; senão nomes por `ordem`, unidos por `" / "`.
  - `ParticipacaoHistorico = { inscricaoId: string; pessoa: { tipo: 'eu' | 'dependente'; id: string; nome: string };
    evento: { slug: string; nome: string; ano: number }; modalidade: string; categoria: string; nomeEquipe: string | null;
    presenca: 'PENDENTE' | 'PRESENTE' | 'FALTOU'; colocacao: number | null; certificado: boolean; dataProva: string }`
    (`dataProva` = `YYYY-MM-DD`).

- [ ] **Step 1:** Testes de `nomeNaClassificacao`: `{nomeEquipe:' Bacaxá FC ', integrantes:[...]}` → `'Bacaxá FC'`;
  `{nomeEquipe:null, integrantes:[{nomeCompleto:'Bia Lima',ordem:2},{nomeCompleto:'Ana Souza',ordem:1}]}` →
  `'Ana Souza / Bia Lima'`; `{nomeEquipe:'  ', integrantes:[{nomeCompleto:'Marina Costa',ordem:1}]}` → `'Marina Costa'`.
- [ ] **Step 2:** Rodar `pnpm --filter web test -- resultados` → FAIL (função não existe).
- [ ] **Step 3:** Implementar os tipos e funções acima.
- [ ] **Step 4:** Rodar os testes e `pnpm --filter @festival-de-verao/shared-types build` → PASS.
- [ ] **Step 5:** Commit `feat(shared-types): colocação ligada à inscrição e tipos do histórico do atleta`.

### Task 2: Ligação ao salvar o resultado (API)

**Files:**
- Create: `apps/api/src/resultados/ligar-classificacao.ts`
- Modify: `apps/api/src/resultados/resultados.service.ts` (`salvar`, `listar`, `listarAdmin`, `mapResultado`)
- Modify: `apps/api/src/chaveamentos/chaveamentos.service.ts` (`sincronizarResultado`)
- Test: `apps/api/src/resultados/ligar-classificacao.spec.ts`, `apps/api/src/resultados/resultados.spec.ts`,
  `apps/api/src/chaveamentos/chaveamentos.service.spec.ts` (o existente)

**Interfaces:**
- Consumes: `chaveNome`, `nomeNaClassificacao`, `Colocacao` (Task 1).
- Produces:
  - `ligarClassificacao(db: Pick<Prisma.TransactionClient, 'inscricao'>, categoriaId: string,
    classificacao: { posicao: number; nome: string }[], preferidos?: Map<string, string>): Promise<Colocacao[]>` —
    `preferidos` é `chaveNome(nome) → inscricaoId` (vem do chaveamento) e vale antes da busca por nome. Busca
    `inscricao.findMany({ where: { categoriaId, status: 'CONFIRMADA' }, select: { id, nomeEquipe, integrantes: { select: { nomeCompleto, ordem } } } })`;
    nome com mais de uma inscrição → sem id. Devolve itens com `inscricaoId` só quando ligado (sem a chave quando não).
  - `GET /admin/resultados` devolve cada item como `{ posicao, nome, ligado }` e `inscritos` (nomes de exibição das
    confirmadas, ordenados, sem repetidos) por resultado. `GET /resultados` devolve `{ posicao, nome }`.

- [ ] **Step 1:** Testes de `ligarClassificacao` (Prisma mockado): liga por nome sem diferenciar maiúsculas/espaços;
  nome de fora fica sem `inscricaoId`; dois inscritos com o mesmo nome → nenhum ligado; `preferidos` ganha da busca;
  a consulta filtra `status: 'CONFIRMADA'` (assim, inscrição cancelada depois perde a ligação ao salvar de novo).
- [ ] **Step 2:** Testes no `resultados.spec.ts`: `salvar` grava `inscricaoId` no JSON; `listar` (público) não tem
  `inscricaoId` nem `ligado` em nenhum item; `listarAdmin` tem `ligado: true/false`, sem `inscricaoId`, e `inscritos`.
- [ ] **Step 3:** Teste no spec do chaveamento: ao ter campeão, a classificação gravada leva o `inscricaoId` do
  `ParticipanteChave` (via `preferidos`).
- [ ] **Step 4:** Rodar `cd apps/api && npx jest src/resultados src/chaveamentos` → FAIL.
- [ ] **Step 5:** Implementar. Em `salvar`, ligar antes do `upsert` (depois do `validarResultado`); em
  `sincronizarResultado`, montar `preferidos` com os participantes que têm `inscricaoId` (`chaveNome(p.nome)`) e ligar
  `r.classificacao` com o `tx`. `listarAdmin` busca as confirmadas das categorias listadas numa consulta só
  (`categoriaId: { in: [...] }`) para montar `inscritos`.
- [ ] **Step 6:** Rodar os testes → PASS. Commit `feat(api): liga a colocação à inscrição ao salvar o resultado`.

### Task 3: Editor de resultados no painel

**Files:**
- Modify: `apps/web/src/components/admin/resultados/EditorResultados.tsx`
- Modify: `apps/web/src/app/admin/(painel)/acoes-conteudo.ts` (ação que salva o resultado)
- Create: `apps/web/src/lib/resultado-envio.ts`
- Test: `apps/web/src/lib/resultado-envio.test.ts`

**Interfaces:**
- Consumes: `Resultado.inscritos`, `Colocacao.ligado` (Task 1/2).
- Produces: `corpoDoResultado(r: Resultado): { publicado: boolean; classificacao: { posicao: number; nome: string }[]; grupos: Grupo[] | null; mataMata: FaseMataMata[] | null }`
  — o corpo que a ação manda, sem `ligado`/`inscricaoId` nem campos só de leitura; e
  `marcaDoNome(nome: string, inscritos: string[]): 'inscrito' | 'fora' | null` (`null` para nome vazio; compara com
  `chaveNome`).

- [ ] **Step 1:** Testes: `corpoDoResultado` de um resultado com itens `{posicao, nome, ligado: true}` devolve itens só
  com `posicao` e `nome`; `marcaDoNome('  bacaxá fc', ['Bacaxá FC'])` → `'inscrito'`; nome de fora → `'fora'`; `''` →
  `null`.
- [ ] **Step 2:** `pnpm --filter web test -- resultado-envio` → FAIL.
- [ ] **Step 3:** Implementar; a ação de salvar passa a usar `corpoDoResultado` (conferir o que ela manda hoje e
  manter os mesmos campos). No editor: o `datalist` da classificação final junta `r.inscritos` e as equipes dos
  grupos (sem repetir); cada linha mostra ao lado do campo um texto pequeno: "inscrito" (`text-verde`) ou "fora da
  lista · não entra no histórico" (`text-tinta-3`), pela `marcaDoNome` (recalcula ao digitar).
- [ ] **Step 4:** Rodar os testes → PASS. Commit `feat(web): painel sugere os inscritos na classificação final`.

### Task 4: API do histórico

**Files:**
- Create: `apps/api/src/historico-atleta/historico-atleta.module.ts`, `historico-atleta.controller.ts`,
  `historico-atleta.service.ts`; registrar o módulo no `app.module.ts`
- Test: `apps/api/src/historico-atleta/historico-atleta.service.spec.ts`, `historico-atleta.controller.spec.ts`

**Interfaces:**
- Consumes: `ParticipacaoHistorico` (Task 1); `inscricaoId` no JSON (Task 2).
- Produces: `GET /api/users/me/historico` (`@Controller('users/me/historico')`, `UserJwtGuard`, usuário pelo mesmo
  decorator que o `users.controller.ts` usa) → `ParticipacaoHistorico[]`, ordenado por `dataProva` desc, depois
  `evento.nome`, `modalidade`, `categoria`. `HistoricoAtletaService.listar(userId: string): Promise<ParticipacaoHistorico[]>`.

- [ ] **Step 1:** Testes do serviço (Prisma mockado):
  - consulta de integrantes com `inscricao.status: 'CONFIRMADA'` e `OR: [{ userId }, { dependente: { responsavelId: userId } }]`;
  - `pessoa.tipo` `'eu'` (pelo `userId`) e `'dependente'` (com o nome do dependente);
  - colocação vem do `Resultado` da categoria só com `publicado: true` e item com o mesmo `inscricaoId`; resultado não
    publicado → `colocacao: null`;
  - mesma pessoa em duas categorias do mesmo evento → duas participações, cada uma com a sua colocação;
  - `certificado` true só com `presencaDia: 'PRESENTE'`; `ano` e `dataProva` da `dataInicio` (`2026-03-14` → 2026,
    `'2026-03-14'`).
- [ ] **Step 2:** Teste do controller: sem token → 401 (guard); chama `listar` com o id do token.
- [ ] **Step 3:** `cd apps/api && npx jest src/historico-atleta` → FAIL.
- [ ] **Step 4:** Implementar: uma consulta de integrantes (com inscrição → categoria → modalidade → evento, e
  `categoria.resultado` com `publicado` e `classificacao`), mapeamento puro em função exportada
  `mapearParticipacao(...)` no mesmo arquivo do serviço.
- [ ] **Step 5:** Testes → PASS. Commit `feat(api): histórico do atleta em GET /users/me/historico`.

### Task 5: Aba "Meu histórico" (front)

**Files:**
- Create: `apps/web/src/lib/historico.ts`, `apps/web/src/lib/historico.test.ts`
- Create: `apps/web/src/lib/api/historico.ts` (`import "server-only"`; `listarMeuHistorico(token)` via `api()`)
- Create: `apps/web/src/app/(site)/minha-conta/(abas)/historico/page.tsx` (+ `loading.tsx` no padrão das outras abas)
- Create: `apps/web/src/components/site/conta/CartaoParticipacao.tsx`, `FiltroPessoaHistorico.tsx` (client, filtro por
  `?pessoa=` na URL)
- Modify: `apps/web/src/components/site/conta/MenuConta.tsx` (`atalhosConta`: `{ href: "/minha-conta/historico", rotulo: "Meu histórico", icone: "trofeu" }` depois de "Minhas inscrições")

**Interfaces:**
- Consumes: `GET /users/me/historico` (Task 4), `ParticipacaoHistorico`.
- Produces (puras, em `lib/historico.ts`):
  - `pessoasDoHistorico(p: ParticipacaoHistorico[]): { id: string; nome: string; tipo: 'eu' | 'dependente' }[]` (sem
    repetir; "eu" primeiro).
  - `filtrarPorPessoa(p, pessoaId: string | null)`.
  - `agruparPorAno(p): { ano: number; itens: ParticipacaoHistorico[] }[]` (anos desc, ordem interna preservada).
  - `resumoHistorico(p): { participacoes: number; presencas: number; podios: number }` (pódio = colocação 1 a 3).
  - `rotuloColocacao(n: number | null): { texto: string; tom: 'ouro' | 'prata' | 'bronze' | 'neutro' } | null`
    (`1` → `{'1º lugar','ouro'}`, `5` → `{'5º lugar','neutro'}`, `null` → `null`).

- [ ] **Step 1:** Testes das cinco funções com os valores acima e um caso com dois anos e um dependente.
- [ ] **Step 2:** `pnpm --filter web test -- historico` → FAIL.
- [ ] **Step 3:** Implementar as funções; depois a página: `await connection()` e `exigirUsuario()` como nas outras
  abas, `listarMeuHistorico`, filtro só se `pessoasDoHistorico(...).length > 1`, três números do resumo no topo,
  listas por ano com `CartaoParticipacao` (evento, "modalidade · categoria", equipe se houver, "Nome · Presente /
  Não compareceu / Aguardando a prova", colocação com o tom; botões "Ver a inscrição" →
  `/minha-conta/inscricoes/[id]` e, com `certificado`, "Certificado" → `/minha-conta/inscricoes/[id]/certificado`).
  Ouro `#c99700`, prata `#7d8a99`, bronze `#a0612f` sobre fundo claro (contraste AA com texto branco não é exigido:
  usar o tom como borda/ícone e o texto em `text-marinho`). Vazio: "Suas participações aparecem aqui depois da
  inscrição confirmada." + botão "Ver eventos" (`/eventos`).
- [ ] **Step 4:** `pnpm --filter web test` e `pnpm --filter web lint` → PASS. Commit
  `feat(web): aba Meu histórico na Minha conta`.

### Task 6: Dados de exemplo, script dos resultados antigos, e2e e docs

**Files:**
- Modify: `apps/api/prisma/seed-exemplo.ts` (nova `semearHistoricoExemplo(prisma)`, chamada depois de
  `semearConteudoExemplo`)
- Create: `apps/api/prisma/ligar-resultados.ts` (+ script `db:ligar-resultados` no `package.json` da API)
- Test: `apps/api/src/seed-exemplo.spec.ts` (o existente), `apps/web/e2e/historico.spec.ts`
- Modify: `CLAUDE.md`, `docs/roadmap.md`, `docs/operacao.md`

**Interfaces:**
- Consumes: `ligarClassificacao` (Task 2).
- Produces: inscrição `CONFIRMADA` da Marina na Copa de Futsal 2026, `futsal-adulto`, `nomeEquipe: 'Unidos de Itaúna'`,
  integrante Marina (ordem 1, `ehResponsavel`), `presencaDia: 'PRESENTE'`; resultado dessa categoria religado (2º
  lugar). Idempotente: se a Marina já tem inscrição nessa categoria, não cria outra. O `limparExemplo` já apaga as
  inscrições das categorias de exemplo e da Marina (conferir no teste).

- [ ] **Step 1:** Teste no `seed-exemplo.spec.ts`: `semearHistoricoExemplo` cria a inscrição com esses dados uma vez
  só (segunda chamada não cria) e grava a classificação com `inscricaoId` no 2º lugar.
- [ ] **Step 2:** Implementar `semearHistoricoExemplo` e o `ligar-resultados.ts`: percorre todos os `Resultado`, roda
  `ligarClassificacao` e mostra quantos itens ligaria por categoria; só grava com `-- --gravar` (prévia por padrão,
  como o `limpar-exemplo`).
- [ ] **Step 3:** `apps/web/e2e/historico.spec.ts` (sessão da Marina de `e2e/sessoes.ts`): abre
  `/minha-conta/historico`, vê "Copa de Futsal 2026", "2º lugar" e o link "Certificado"; passa no axe como os outros
  specs.
- [ ] **Step 4:** Docs: no `CLAUDE.md`, a rota `/minha-conta/historico`, o endpoint `GET /users/me/historico`, o
  `inscricaoId` na classificação (nunca público) e o `db:ligar-resultados`; no `docs/operacao.md`, quando rodar o
  `db:ligar-resultados` no servidor; no `docs/roadmap.md`, o item em "Feito".
- [ ] **Step 5:** Verificação final: `pnpm build && pnpm test && pnpm lint` (e `pnpm --filter web test:e2e` se o MySQL
  local estiver de pé) → tudo verde. Commit `feat: histórico do atleta (dados de exemplo, script e docs)`.
