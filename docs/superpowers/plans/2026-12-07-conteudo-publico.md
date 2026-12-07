# Etapa 2: conteúdo público — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eventos, modalidades e categorias, projetos e turmas, notícias, resultados, fotos e Instagram passam a vir
da API no site e no painel. As telas do painel que já existem passam a salvar de verdade, e o painel ganha só a tela
de notícias.

**Quem cria o quê (decisão de 2026-12-07):**
- **Equipe de desenvolvimento, no código (seed):** eventos, projetos e turmas, e toda a aparência (cor, ícone,
  pictograma, logo, identidade visual, fotos padrão), slug, `publicado`, `destaque` e `ativo`. O evento novo chega
  pronto: a equipe monta a página, adiciona o card e pronto. O painel **não cria evento nem projeto**.
- **Organização, no painel:** dentro de um evento que já existe, **cria e edita modalidades e categorias** (nome,
  textos, local, datas, responsável, formato, atletas, documentos exigidos, vagas, idades, preço, prazos) e remove
  categoria sem inscrição; edita os dados de texto do evento e do projeto; lança resultados; troca fotos; cria,
  edita e apaga notícias; muda o Instagram. Modalidade criada pelo painel nasce com a aparência padrão (cor da
  próxima onda em rodízio, ícone `bola`, sem pictograma); se precisar de outra, a equipe ajusta no código.

**Architecture:** O back ganha os modelos de conteúdo (Prisma), uma API pública sem login (`@SkipThrottle`, só o que
está publicado) e as rotas `/admin/...` de edição. Imagens públicas são gravadas em `PUBLIC_STORAGE_PATH` já
redimensionadas (sharp, WebP). O front lê tudo por `src/lib/api/*` com `'use cache'` + `cacheTag` + `cacheLife`, sem
buscar nada no build: as páginas chamam `await connection()` antes de ler (o CI faz `pnpm build` sem API). As ações do
painel são Server Actions que chamam a API e depois `updateTag`. As imagens chegam ao navegador por um Route Handler do
Next (`/arquivos/publicos/[nome]`), como os documentos privados da etapa 1.

**Tech Stack:** NestJS 11, Prisma 6 + MySQL 8.4, class-validator, sharp, Jest; Next.js 16 (App Router,
`cacheComponents`), React 19, Tailwind 4, Vitest, Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-07-dados-reais-design.md`, seção "3. Conteúdo público + painel (etapa 2)" e
"Arquivos".

## Global Constraints

- Branch `feat/conteudo-publico` (já criada a partir da `main` com a etapa 1). Commits pequenos, sem push nem merge, sem
  nenhuma menção a Claude/IA nas mensagens.
- Código, mensagens de erro, textos de tela e docs em pt-BR.
- Next 16 tem mudanças incompatíveis. Antes de escrever código do front, leia em
  `apps/frontend/node_modules/next/dist/docs/01-app/`: `01-getting-started/08-caching.md`,
  `03-api-reference/04-functions/cacheTag.md`, `cacheLife.md`, `updateTag.md`, `connection.md` e
  `03-api-reference/04-functions/generate-static-params.md` (seção "With Cache Components").
- **Nada de busca à API no build.** Rotas dinâmicas do site e do painel que passam a ler a API **perdem o
  `generateStaticParams`**, e toda página que lê conteúdo chama `await connection()` (de `next/server`) antes. O
  `loading.tsx` de `(site)` e de `admin/(painel)` já faz o `<Suspense>`. `pnpm build` sem API rodando precisa passar.
- Funções públicas de `src/lib/api/*`: `'use cache'`, `cacheLife("minutes")`, `cacheTag(<tag>)`. Tags: `eventos`,
  `projetos`, `noticias`, `resultados`, `fotos`, `redes`. Toda Server Action do painel chama `updateTag` das tags que
  a mudança afeta (mudar modalidade/categoria ⇒ `eventos` e `resultados`).
- Conteúdo não publicado (evento `publicado = false`, modalidade `ativa = false`, projeto `ativo = false`, notícia
  `publicada = false`, resultado `publicado = false`) nunca sai na API pública: 404 no detalhe, ausente nas listas.
- Painel: só `ADMIN` cria modalidade, edita evento, projeto, fotos e redes, e cria/edita/apaga notícias.
  `GESTOR_MODALIDADE` edita a modalidade e cria, edita e remove categorias e resultados **só** das modalidades que
  coordena, checado no serviço; fora disso, 404 "não encontrado" (como a etapa 1 faz com recurso de outra pessoa).
  Nenhuma rota cria ou apaga evento, projeto ou turma, e nenhum DTO do painel aceita campo de aparência (`cor`,
  `icone`, `pictograma`, `logo`, cores da identidade), `slug`, `publicado`, `destaque` ou `ativo`
  (`forbidNonWhitelisted` dá 400).
- **Seed não desfaz o que a organização editou.** Os seeds rodam de novo a cada evento novo, inclusive em produção. No
  `upsert`, o `create` leva tudo, e o `update` só leva os campos que são do código: aparência (cor, ícone,
  pictograma, logo, identidade), `ordem`, `publicado`, `destaque` e `ativo`. Tudo o que o painel edita (textos,
  datas, formato, atletas, documentos exigidos, vagas, idades, preço, prazos, resultados, fotos, notícias) nunca
  entra no `update`. Categoria que só existe no banco (criada pelo painel) não é tocada pelo seed.
- Datas de dia (`dataInicio`, `dataFim`, `dataProva`, `data` da notícia) são `@db.Date` e trafegam como `AAAA-MM-DD`.
  "Hoje" é o dia em `America/Sao_Paulo`.
- Imagens públicas: só JPEG, PNG ou WebP **reais** (bytes iniciais), até 5 MB (`LIMITE_FOTO_BYTES` do front), saída
  WebP com no máximo 1920 px de largura, nome `<uuid>.webp`. A API devolve a URL como `${PUBLIC_FILES_URL}/<nome>`
  (padrão `/arquivos/publicos`). Trocar a imagem apaga o arquivo antigo.
- Nenhuma URL externa montada com dado do usuário: o Route Handler de imagens só aceita `^[0-9a-f-]{36}\.webp$`; o
  Instagram só aceita perfil (regra de `src/lib/redes.ts`, repetida no back).
- Toda lista do site tem estado vazio com texto (nada de seção em branco): eventos, modalidades, projetos, turmas,
  notícias, resultados e calendário.
- Fica **fora** desta etapa, ainda com `dados.ts`: inscrição (`/inscricao/...` usa a categoria real, mas o envio
  continua de exemplo), convite, autorização, "Minha conta → Inscrições", o bloco de pendências da página do Festival
  e as telas do painel de inscrições, documentos, lista de espera, relatórios e o resumo do Festival
  (`PainelFestival`). Os `/modalidades` públicos do back continuam (saem na etapa 5).
- Antes de concluir: `pnpm build && pnpm test && pnpm lint` na raiz, `pnpm --filter frontend test` e
  `pnpm --filter frontend test:e2e`, todos verdes. `npm audit`/`pnpm audit --prod` depois de instalar o sharp.

## Review Focus

1. **Rate limit derrubando o site:** toda leitura pública chega ao Nest pelo IP do servidor do Next, e o throttler
   global é 60/min por IP. Os controllers públicos de conteúdo e o de arquivos públicos levam `@SkipThrottle()`.
   Teste: metadado de skip nos controllers (Tasks 4, 6, 7, 8, 9) e no de arquivos (Task 3).
2. **Banco sem conteúdo:** produção começa só com o seed principal (Festival, sem notícias, projetos nem resultados).
   Home, `/projetos`, `/noticias`, `/resultados` e `/calendario` mostram estado vazio, sem erro 500. O e2e roda com
   o seed de exemplo, então esse caso fica com: Vitest nas funções puras com listas vazias
   (`inscricoesAbertas([], [])`, `noticiasRecentes([], 3)`, `agenda([], …)`, em `portal.test.ts`, Task 10) e a
   conferência manual com o banco só com o seed principal (Task 10, Step 5).
3. **Rascunho vazando:** notícia despublicada, evento despublicado ou resultado não publicado acessado pelo slug
   direto. Precisa dar 404 e não aparecer em listas, nem nas modalidades do evento. Testes nos serviços
   (Tasks 4, 7, 8).
4. **Nome de arquivo malicioso:** `GET /api/publico/arquivos/..%2F.env`, nome com barra ou extensão errada, e o mesmo no
   Route Handler do front. Resposta 404 sem tocar o disco nem chamar a API. Testes nas Tasks 3 e 10.
5. **Gestor fora da sua modalidade:** gestor troca o id na URL para editar a categoria ou o resultado de outra
   modalidade. Precisa receber 404. Testes nas Tasks 5 e 8.
6. **Seed apagando edição do painel:** a organização muda o resumo do Festival e as vagas de uma categoria; a equipe
   adiciona um evento novo ao seed e roda `pnpm db:seed` em produção. O resumo e as vagas editados continuam. Teste no
   spec dos seeds (Task 2).

---

### Task 1: Contrato de conteúdo em `shared-types`

**Files:**
- Create: `packages/shared-types/src/conteudo.ts`, `packages/shared-types/src/resultados.ts`
- Modify: `packages/shared-types/src/index.ts` (reexporta os dois), `apps/frontend/src/lib/tipos.ts`,
  `apps/frontend/src/lib/resultados.ts`, `apps/frontend/src/lib/visualModalidade.ts`
- Test: `apps/frontend/src/lib/resultados.test.ts` (já existe; tem de continuar verde sem mudar asserções)

**Interfaces:**
- Produces (em `@festival-de-verao/shared-types`):
  - Listas `as const` e tipos: `FORMATOS`/`Formato`, `CORES_ONDA`/`CorOnda`, `PICTOGRAMAS`/`IdPictograma`,
    `ICONES_CONTEUDO`/`IconeConteudo` (os ids de `iconesGenericos` de `visualModalidade.ts`), `GENEROS_CATEGORIA`
    (`"masculino" | "feminino" | "misto" | "livre"`), `CHAVES_FOTO_CAPA` (`"eventos" | "projetos" | "noticias" |
    "calendario" | "resultados"`), `SituacaoEvento`, `SituacaoModalidade`.
  - Interfaces com o formato de hoje de `src/lib/tipos.ts` (`Evento`, `IdentidadeVisual`, `Modalidade`, `Categoria`,
    `Projeto`, `Turma`, `Noticia`, `Jogo`, `Grupo`, `FaseMataMata`, `Resultado`), com estas diferenças: campos
    opcionais viram `T | null`; `Categoria` ganha `slug`, `idadeMinima: number | null`, `idadeMaxima: number | null`,
    `atletasMin`, `atletasMax`; `Evento.inscricoesAte` vira `string | null` (AAAA-MM-DD); `Evento` ganha
    `publicado: boolean`; `Resultado` ganha `categoriaId` e `publicado`; `Modalidade.icone: IconeConteudo`,
    `Modalidade.pictograma: IdPictograma | null`; `Projeto.icone: IconeConteudo`; `Projeto` ganha `ativo`; `Turma`
    ganha `idadeMinima`/`idadeMaxima: number | null`; `Noticia` ganha `id` e `publicada`.
  - `FotoCapa { chave: ChaveFotoCapa; url: string; descricao: string }`, `Redes { instagram: string | null }`.
  - `validarResultado(r: Resultado): string[]`, movida de `apps/frontend/src/lib/resultados.ts` sem mudar o texto das
    mensagens (o back e o front passam a usar a mesma função, como pede o spec).
- `apps/frontend/src/lib/tipos.ts` deixa de declarar esses tipos e passa a reexportá-los do pacote. Fica com
  `NomeIcone`, os tipos de inscrição/documento ainda fictícios e o que for só visual.

- [ ] **Step 1:** Mova `validarResultado` (e as funções auxiliares dela) para `packages/shared-types/src/resultados.ts`.
  Faça `apps/frontend/src/lib/resultados.ts` reexportar de lá.
- [ ] **Step 2:** Run `pnpm --filter @festival-de-verao/shared-types build && pnpm --filter frontend test`.
  Expected: PASS (`resultados.test.ts` sem mudanças).
- [ ] **Step 3:** Escreva `conteudo.ts`, troque `tipos.ts` por reexportação e ajuste `visualModalidade.ts` para usar
  `IdPictograma`/`IconeConteudo` do pacote.
- [ ] **Step 4:** Run `pnpm --filter frontend exec tsc --noEmit`. Os erros esperados são só de `null` contra `undefined`
  e de `inscricoesAte`. Nos componentes, corrija com `?? undefined`/`formatarData` (de `src/lib/portal.ts`), sem mudar o
  comportamento. `dados.ts` passa a montar os objetos no formato novo (`null` no lugar de campo ausente, `slug` e idades
  nas categorias, `inscricoesAte: "2026-12-20"`). Run `pnpm --filter frontend test && pnpm --filter frontend lint`.
  Expected: PASS.
- [ ] **Step 5: Commit** `feat(tipos): contrato de conteúdo público e validação de resultados compartilhados`

### Task 2: Modelos de conteúdo no Prisma, migration e seeds

**Files:**
- Modify: `apps/backend/prisma/schema.prisma`, `apps/backend/prisma/seed.ts`, `apps/backend/prisma/seed-exemplo.ts`,
  `apps/backend/src/seed-exemplo.spec.ts`, os usos de `tamanhoEquipe` em `apps/backend/src/inscricoes/**` e
  `apps/backend/src/modalidades/**` (com specs)
- Create: `apps/backend/prisma/migrations/20261208120000_conteudo_publico/migration.sql`,
  `apps/backend/src/common/utils/slug.util.ts` (+ spec), `apps/backend/src/common/utils/hoje.util.ts` (+ spec),
  `apps/backend/prisma/conteudo/semear.ts` (+ `semear.spec.ts`), `apps/backend/prisma/conteudo/festival-2027.ts` e
  os arquivos de dados dos eventos/projetos de exemplo (`prisma/conteudo/exemplo/*.ts`)

**Interfaces:**
- Produces (Prisma):
  - `Evento` (`eventos`): `id`, `slug @unique`, `nome`, `edicao` (20), `resumo` (300), `periodo` (120), `local` (200),
    `dataInicio`/`dataFim` `@db.Date`, `destaque Boolean @default(false)`, `publicado Boolean @default(true)`,
    `imagem String?` (nome do arquivo público), `imagemDescricao String?` (160), `corPrincipal String?` (7),
    `corTexto String?` (7), `logo String?` (caminho de arquivo do front, só pelo seed nesta etapa), timestamps;
    `modalidades Modalidade[]`, `noticias Noticia[]`.
  - `Modalidade`: + `eventoId` (obrigatório, `onDelete: Restrict`), `cor` (20), `icone` (30), `pictograma String?`,
    `dataProva @db.Date?`; o `@unique` de `nome` e `slug` vira `@@unique([eventoId, nome])` e
    `@@unique([eventoId, slug])`; + `documentos ModalidadeDocumento[]`.
  - `ModalidadeDocumento` (`modalidades_documentos`): `modalidadeId` + `tipoId`, `@@id([modalidadeId, tipoId])`,
    `ordem Int`.
  - `Categoria`: `tamanhoEquipe` vira `atletasMin`/`atletasMax` (`Int @default(1)`); + `descricao String?` (200) e
    `genero GeneroCategoria @default(LIVRE)` (`enum GeneroCategoria { MASCULINO FEMININO MISTO LIVRE }`).
  - `Projeto` (`projetos`): `slug @unique`, `nome`, `resumo` (300), `descricao Text`, `publico` (150),
    `responsavel` (150), `contatoWhatsapp` (30), `icone` (30), `imagem?`, `imagemDescricao?`,
    `ativo @default(true)`, `turmas Turma[]`.
  - `Turma` (`turmas`): `projetoId` (`onDelete: Cascade`), `nome`, `diasSemana Json` (lista de dias por extenso,
    como no front), `horario` (60), `local` (200), `faixaEtaria` (60), `idadeMinima Int?`, `idadeMaxima Int?`,
    `vagas Int`, `matriculasAbertas @default(true)`, `ordem Int`.
  - `Noticia` (`noticias`): `slug @unique`, `titulo` (200), `data @db.Date`, `resumo` (300), `corpo Text`
    (parágrafos separados por linha em branco), `imagem?`, `imagemDescricao?`, `eventoId String?`
    (`onDelete: SetNull`), `publicada @default(false)`.
  - `Resultado` (`resultados`): `categoriaId @unique` (`onDelete: Cascade`), `classificacao Json`, `grupos Json?`,
    `mataMata Json?`, `publicado @default(false)`, `atualizadoPorId String?`, timestamps.
  - `FotoCapa` (`fotos_capa`): `chave @id` (30), `arquivo`, `descricao` (160).
  - `Configuracao` (`configuracoes`): `chave @id` (60), `valor Text`.
- Produces (utils): `gerarSlug(texto: string, max: number): string` (a `normalizarSlug` de `modalidades.service.ts`,
  movida, e o serviço passa a importar dela); `hojeISO(agora?: Date): string` (dia em `America/Sao_Paulo`,
  `AAAA-MM-DD`).

- [ ] **Step 1: Testes dos utils.** `hojeISO(new Date("2027-01-10T02:30:00Z"))` → `"2027-01-09"` (23h30 em SP);
  `hojeISO(new Date("2027-01-10T03:00:00Z"))` → `"2027-01-10"`; `gerarSlug("Vôlei de Praia 4x4", 120)` →
  `"volei-de-praia-4x4"`. Run `pnpm --filter festival-verao-back test -- slug hoje`. Expected: FAIL.
- [ ] **Step 2:** Implemente os utils. Run de novo. Expected: PASS.
- [ ] **Step 3:** Altere o `schema.prisma` e gere a migration com
  `pnpm --filter festival-verao-back exec prisma migrate dev --create-only --name conteudo_publico`. Edite o SQL para os
  bancos de dev que já têm modalidades:
  1. criar `eventos` e inserir o Festival 2027 com id fixo `00000000-0000-4000-8000-000000002027`;
  2. adicionar `evento_id` com esse valor como padrão, criar a FK e tirar o padrão;
  3. `atletas_min = atletas_max = tamanho_equipe` antes de apagar `tamanho_equipe`;
  4. `cor = 'turquesa'` e `icone = 'bola'` nas linhas existentes.

  Renomeie a pasta para `20261208120000_conteudo_publico`. Run `pnpm db:migrate`. Expected: migration aplicada sem
  erro no banco de dev.
- [ ] **Step 4:** Troque `tamanhoEquipe` por `atletasMin`/`atletasMax` no back. Onde o serviço exigia
  `integrantes === tamanhoEquipe`, passe a exigir `atletasMin <= integrantes <= atletasMax`, com a mensagem
  "A equipe desta categoria precisa ter de {min} a {max} atletas." (ou "exatamente {n} atletas" quando
  min = max). Nos DTOs de categoria, `atletasMin`/`atletasMax` são `@IsInt @Min(1) @Max(30)`; o serviço recusa
  min > max ("O mínimo de atletas não pode passar do máximo."). Mantenha a trava que já existe para inscritos: com
  inscrição ativa, não muda. Atualize as specs. Run `pnpm --filter festival-verao-back test`. Expected: PASS.
- [ ] **Step 5: Seeds.**
  - `seed.ts` cria (upsert por slug) o evento Festival 2027 com o id fixo do Step 3:
    - nome "Festival de Verão Saquarema", edição "2027", local "Praias de Saquarema, RJ", destaque `true`,
      identidade `#ec1270`/`#ffffff`/`/marca/logo-festival.png`;
    - `dataInicio`/`dataFim` = menor/maior `dataProva`, e `periodo` em texto a partir delas;
    - as `MODALIDADES_INICIAIS` ligadas a ele, cada uma com `dataProva` (de `dataResumo`, ano 2027), `cor` em rodízio
      por `CORES_ONDA`, `pictograma` quando o slug estiver em `PICTOGRAMAS` e `icone: "bola"`;
    - `ModalidadeDocumento` com os tipos de documento que já são semeados;
    - nada de notícia, projeto ou resultado.
  - `seed-exemplo.ts` ganha `semearConteudoExemplo(prisma)`, chamada pelo `main`:
    - os eventos "Corrida de Saquarema 2027" e "Copa de Futsal 2026" com as modalidades e categorias de `dados.ts`;
    - os 3 projetos com turmas, as 4 notícias (publicadas) e os 2 resultados de futsal (publicados), copiados de
      `dados.ts`;
    - tudo sem imagem e idempotente (upsert por slug).

  Os dois seeds seguem a regra "seed não desfaz o que a organização editou" (Global Constraints): `create` completo e
  `update` só com os campos do código. Para isso, o conteúdo de cada evento/projeto fica num objeto de dados
  (`prisma/conteudo/festival-2027.ts` etc.), e uma função `semearEvento(prisma, dados)` /
  `semearProjeto(prisma, dados)` em `prisma/conteudo/semear.ts` faz os upserts. Evento novo = arquivo novo de dados
  + uma linha no seed.

  Atualize o `seed-exemplo.spec.ts`: recusa em produção, e rodar duas vezes não duplica nada (conferir que as chamadas
  são `upsert`). Crie `prisma/conteudo/semear.spec.ts`: o `update` do upsert do evento não tem `resumo`, `periodo`,
  `local`, `dataInicio` nem `dataFim`; o da modalidade não tem `nome`, `descricao`, `local`, `dataProva` nem
  documentos; o da categoria não tem `nome`, `vagas`, `atletasMin`, `atletasMax`, `idadeMinima`, `idadeMaxima`,
  `preco`, `inscricoesInicio` nem `inscricoesFim`; o do projeto não tem `resumo`, `descricao`, `responsavel` nem
  `contatoWhatsapp`; o da turma não tem `vagas` nem `matriculasAbertas`.
- [ ] **Step 6:** Run `pnpm db:seed && pnpm --filter festival-verao-back db:seed:exemplo && pnpm --filter festival-verao-back test`.
  Expected: seeds sem erro e testes PASS.
- [ ] **Step 7: Commit** `feat(back): modelos de eventos, projetos, notícias, resultados, fotos e configurações`

### Task 3: Armazenamento e entrega de imagens públicas

**Files:**
- Create: `apps/backend/src/common/storage/imagens-publicas.service.ts` (+ spec),
  `apps/backend/src/common/storage/arquivos-publicos.controller.ts` (+ spec)
- Modify: `apps/backend/src/common/storage/storage.module.ts`, `apps/backend/package.json` (dependência `sharp`),
  `.env.example`, `scripts/e2e-api.mjs` (`PUBLIC_STORAGE_PATH: "./storage-e2e-publico"`), `.gitignore`
  (`apps/backend/storage-e2e-publico/`)

**Interfaces:**
- Produces: `ImagensPublicasService.salvar(buffer: Buffer): Promise<string>` (devolve o nome `<uuid>.webp`);
  `.excluir(nome: string | null): Promise<void>` (ignora `null` e arquivo ausente); `.url(nome: string | null): string |
  null` (`${PUBLIC_FILES_URL}/${nome}`); `.abrir(nome: string): fs.ReadStream` (404 se o nome não casa com
  `^[0-9a-f-]{36}\.webp$` ou o arquivo não existe). Variáveis: `PUBLIC_STORAGE_PATH` (padrão `./storage/publico`),
  `PUBLIC_FILES_URL` (padrão `/arquivos/publicos`).
- Produces: `GET /api/publico/arquivos/:nome` com `@SkipThrottle()`, `Content-Type: image/webp`,
  `Cache-Control: public, max-age=31536000, immutable`.

- [ ] **Step 1: Testes.**
  - Um PNG pequeno gerado com sharp nos testes vira `.webp` com largura ≤ 1920, e um de 3000 px sai com 1920.
  - Um PDF (`%PDF-`) com nome de imagem dá 400 "Envie uma foto em JPG, PNG ou WebP." (mesmo texto de `validarFoto`).
  - Mais de 5 MB dá 413 "A foto passa de 5 MB. Reduza o tamanho e tente de novo.".
  - `abrir("../.env")`, `abrir("a/b.webp")` e `abrir("x.png")` dão 404.
  - O controller tem o metadado de `SkipThrottle`.

  Run `pnpm --filter festival-verao-back test -- imagens-publicas arquivos-publicos`. Expected: FAIL.
- [ ] **Step 2:** `pnpm --filter festival-verao-back add sharp`; implemente (detecção pelos bytes iniciais como em
  `StorageService`, `sharp(buffer).rotate().resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 82 })`).
  Run de novo. Expected: PASS. Run `pnpm audit --prod`. Expected: sem vulnerabilidade alta nova.
- [ ] **Step 3: Commit** `feat(back): imagens públicas redimensionadas e servidas em /publico/arquivos`

### Task 4: API pública de eventos e modalidades

**Files:**
- Create: `apps/backend/src/eventos/eventos.module.ts`, `eventos.controller.ts`, `eventos.service.ts`,
  `eventos.mapper.ts` (+ specs)
- Modify: `apps/backend/src/app.module.ts`

**Interfaces:**
- Consumes: `hojeISO`, `ImagensPublicasService.url`, `estaComInscricoesEfetivamenteAbertas`
  (`common/utils/janela-inscricao.util.ts`), `STATUS_QUE_OCUPAM_VAGA`.
- Produces: `GET /eventos` → `Evento[]` (publicados, ordem `dataInicio`; modalidades ativas e categorias incluídas,
  porque home, `/eventos` e `/calendario` usam isso); `GET /eventos/:slug` → `Evento`;
  `GET /eventos/:slug/modalidades/:modalidade` → `Modalidade`. Todos com `@SkipThrottle()`.
- Mapper (funções puras, testáveis sem Prisma):
  - `situacaoEvento(evento, hoje: string): SituacaoEvento`: `encerrado` se `dataFim < hoje`; `aberto` se alguma
    categoria de modalidade ativa está efetivamente aberta; senão `em_breve`.
  - `situacaoModalidade(m, hoje): SituacaoModalidade`: `aberta` se alguma categoria está aberta; `encerrada` se o
    evento acabou ou se todas as categorias têm `inscricoesFim` no passado; senão `em_breve`.
  - `faixaEtaria(min, max)`: `"12 a 16"`, `"18+"`, `"até 10"` ou `"livre"`.
  - Na modalidade: `formato` vem de `atletasMax` das categorias (1 ⇒ individual, 2 ⇒ dupla, mais ⇒ equipe), mais
    `atletasMin`/`atletasMax` (menor e maior), `idadeMinima` (a menor, ou 0), `documentos` (nomes dos tipos em
    `ordem`), `responsavel = contatoNome ?? ""`, `data = dataResumo`, `horario = horarioResumo`,
    `dataISO = dataProva`.
  - Na categoria: `inscritos` (status que ocupam vaga) e `listaEspera` são contagens.
  - No evento: `inscricoesAte` = maior `inscricoesFim` das categorias, em AAAA-MM-DD, ou `null`.

- [ ] **Step 1: Testes do mapper.** Escreva os valores de cada regra acima, incluindo os limites: evento com
  `dataFim` = hoje continua `aberto`/`em_breve`, e categoria sem `inscricoesFim` nunca deixa a modalidade
  `encerrada`. **Testes do serviço** (Prisma mockado): o `where` de `GET /eventos` filtra `publicado: true` e
  modalidades `ativa: true`; evento despublicado pelo slug dá 404 "Evento não encontrado."; modalidade inativa dá 404
  "Modalidade não encontrada.". O controller tem `SkipThrottle`. Run
  `pnpm --filter festival-verao-back test -- eventos`. Expected: FAIL.
- [ ] **Step 2:** Implemente. Run de novo. Expected: PASS.
- [ ] **Step 3: Commit** `feat(back): API pública de eventos e modalidades`

### Task 5: Painel edita o evento e cria/edita modalidades e categorias

**Files:**
- Create: `apps/backend/src/eventos/admin-eventos.controller.ts`, `apps/backend/src/eventos/dtos/editar-evento.dto.ts`
  (+ specs)
- Modify: `apps/backend/src/modalidades/modalidades.service.ts`, `admin-modalidades.controller.ts`, DTOs de
  modalidade e categoria (+ specs)

**Interfaces:**
- Produces:
  - Eventos (só `ADMIN`):
    - `GET /admin/eventos` → `Evento[]`, inclusive os despublicados;
    - `PATCH /admin/eventos/:id`, só com nome, edição, resumo, período, local, `dataInicio` e `dataFim` (todos
      opcionais; `forbidNonWhitelisted` recusa o resto). Não muda o slug. Recusa `dataFim < dataInicio` com
      "A data de término não pode ser antes do início.";
    - `PUT /admin/eventos/:id/imagem` (multipart `arquivo` + `descricao` 1–160).
  - Modalidades:
    - `POST /admin/modalidades` (só `ADMIN`) ganha `eventoId` obrigatório (evento precisa existir, senão 404
      "Evento não encontrado."), `dataProva?` (AAAA-MM-DD) e `documentos?: string[]` (slugs de `TipoDocumento`
      ativos; slug desconhecido dá 400 "Tipo de documento desconhecido: {slug}."). Slug gerado do nome, único dentro
      do evento (409 "Já existe uma modalidade com este nome neste evento."). Aparência padrão: `cor` =
      `CORES_ONDA[quantidade de modalidades do evento % CORES_ONDA.length]`, `icone = "bola"`, `pictograma = null`.
    - `PATCH /admin/modalidades/:id` (`ADMIN` e o gestor coordenador) aceita os mesmos campos menos `eventoId`; não
      muda o slug.
    - Nenhum dos dois aceita `cor`, `icone`, `pictograma`, `slug` ou `ativa`.
    - `GET /admin/modalidades?evento=<slug>` filtra pelo evento.
  - Categorias (`ADMIN` e o gestor coordenador; para o gestor, o serviço confere
    `modalidade.coordenadorId === admin.id`, senão 404 "Categoria não encontrada." ou "Modalidade não encontrada."):
    - `POST /admin/modalidades/:modalidadeId/categorias` e `PATCH /admin/categorias/:id` ganham `descricao?`,
      `genero` (`@IsIn` de `GeneroCategoria`) e `atletasMin`/`atletasMax` no lugar de `tamanhoEquipe`. Mantém a trava
      atual de não baixar vagas abaixo dos inscritos.
    - `DELETE /admin/categorias/:id` (novo): só sem nenhuma inscrição (de qualquer status); com inscrição, 409 "Esta
      categoria já tem inscrições e não pode ser removida. Feche as inscrições dela.".

- [ ] **Step 1: Testes.**
  - Editar evento com `dataFim` antes de `dataInicio` dá 400.
  - `PATCH /admin/eventos/:id` com `slug`, `cor` ou `publicado` no corpo dá 400 (whitelist); o mesmo para
    `POST /admin/modalidades` com `cor` ou `icone`.
  - Modalidade criada sem cor recebe a cor do rodízio e `icone: "bola"`; com `eventoId` inexistente dá 404; com
    `documentos: ["nao-existe"]` dá 400; nome repetido no mesmo evento dá 409.
  - Gestor editando a categoria de outra modalidade dá 404; editando a sua, passa; criando categoria em modalidade
    de outro dá 404.
  - `DELETE` de categoria com uma inscrição dá 409; sem inscrição, apaga.
  - Trocar a imagem chama `ImagensPublicasService.excluir` com o nome antigo.
  - Rotas de evento sem `ADMIN` são barradas pelo `AdminRolesGuard` (metadado `@AdminRoles(AdminRole.ADMIN)`).

  Run `pnpm --filter festival-verao-back test -- eventos modalidades`. Expected: FAIL.
- [ ] **Step 2:** Implemente. Run de novo e depois a suíte toda. Expected: PASS.
- [ ] **Step 3: Commit** `feat(back): painel edita o evento e cria modalidades e categorias sem mexer na aparência`

### Task 6: Projetos e turmas

**Files:**
- Create: `apps/backend/src/projetos/` (`projetos.module.ts`, `projetos.controller.ts`, `admin-projetos.controller.ts`,
  `projetos.service.ts`, `dtos/salvar-projeto.dto.ts`, `dtos/salvar-turma.dto.ts`, specs)
- Modify: `apps/backend/src/app.module.ts`

**Interfaces:**
- Produces:
  - Público com `@SkipThrottle()`: `GET /projetos` → `Projeto[]` (ativos, com turmas em `ordem`, `inscritos: 0` e
    `listaEspera: 0` até a etapa 4); `GET /projetos/:slug` → `Projeto`.
  - Painel (`ADMIN`): `GET /admin/projetos`, `PATCH /admin/projetos/:id` (só nome, público, resumo, descrição,
    responsável e `contatoWhatsapp`), `PUT /admin/projetos/:id/imagem`. Projetos e turmas são criados pelo seed; o
    painel não cria, não apaga e não edita turma nesta etapa (vagas e matrícula da turma entram na etapa 4).
- Validação: `contatoWhatsapp` só dígitos, 10–13; resumo 10–300; descrição ≥ 20.

- [ ] **Step 1: Testes.** Projeto inativo pelo slug dá 404 "Projeto não encontrado."; a lista pública filtra
  `ativo: true` e traz as turmas em `ordem`; WhatsApp com letras dá 400; `PATCH` com `ativo` no corpo dá 400
  (whitelist); o controller público tem `SkipThrottle`. Run `pnpm --filter festival-verao-back test -- projetos`.
  Expected: FAIL.
- [ ] **Step 2:** Implemente. Run de novo. Expected: PASS.
- [ ] **Step 3: Commit** `feat(back): projetos e turmas na API pública e dados do projeto no painel`

### Task 7: Notícias

**Files:**
- Create: `apps/backend/src/noticias/` (módulo, `noticias.controller.ts`, `admin-noticias.controller.ts`,
  `noticias.service.ts`, `dtos/salvar-noticia.dto.ts`, specs)
- Modify: `apps/backend/src/app.module.ts`

**Interfaces:**
- Produces:
  - Público com `@SkipThrottle()`: `GET /noticias` → `Noticia[]` (publicadas, mais nova primeiro; `eventoSlug` do
    evento ligado, se ele estiver publicado); `GET /noticias/:slug` → `Noticia`.
  - Painel (`ADMIN`): `GET /admin/noticias` (todas), `POST`, `PATCH /admin/noticias/:id`, `DELETE /admin/noticias/:id`
    (apaga a imagem também), `PUT /admin/noticias/:id/imagem`.
- `paragrafos` = `corpo` dividido por linha em branco, sem itens vazios. Slug gerado do título; se já existir, 409
  "Já existe uma notícia com este título." Título 5–200, resumo 10–300, corpo ≥ 20.

- [ ] **Step 1: Testes.**
  - Notícia despublicada pelo slug dá 404 "Notícia não encontrada.".
  - A lista pública filtra `publicada: true` e ordena por `data desc`.
  - `"um\n\n\ndois\n"` vira `["um", "dois"]`.
  - Título repetido dá 409.
  - `DELETE` chama `excluir` da imagem.
  - O controller público tem `SkipThrottle`.

  Run `pnpm --filter festival-verao-back test -- noticias`. Expected: FAIL.
- [ ] **Step 2:** Implemente. Run de novo. Expected: PASS.
- [ ] **Step 3: Commit** `feat(back): notícias na API pública e no painel`

### Task 8: Resultados

**Files:**
- Create: `apps/backend/src/resultados/` (módulo, `resultados.controller.ts`, `admin-resultados.controller.ts`,
  `resultados.service.ts`, `dtos/salvar-resultado.dto.ts` com DTOs aninhados de jogo, grupo e fase, specs)
- Modify: `apps/backend/src/app.module.ts`

**Interfaces:**
- Consumes: `validarResultado` de `@festival-de-verao/shared-types`.
- Produces:
  - `GET /resultados?evento=<slug>` (`@SkipThrottle()`) → `Resultado[]` publicados do evento publicado, em ordem de
    modalidade e categoria.
  - `GET /admin/resultados?evento=<slug>` → `Resultado[]`, inclusive rascunhos, filtrado pelas modalidades do gestor.
  - `PUT /admin/categorias/:id/resultado` (`ADMIN` e `GESTOR_MODALIDADE`), corpo `{ classificacao, grupos?, mataMata?,
    publicado }` → `Resultado`.
- O DTO valida a forma (class-validator, `@ValidateNested` + `@Type`), e o serviço roda `validarResultado`. Se houver
  erros, 400 com `message` = a lista de mensagens (o filtro já junta array). Gestor de outra modalidade recebe 404
  "Categoria não encontrada.".

- [ ] **Step 1: Testes.**
  - Resultado com o mesmo time duas vezes na classificação dá 400 com a mesma mensagem que `validarResultado` produz.
  - Jogo com pênaltis sem empate dá 400.
  - Um resultado válido é salvo por `upsert` em `categoriaId`.
  - Resultado não publicado não aparece no `GET` público.
  - Gestor fora da modalidade recebe 404.
  - O controller público tem `SkipThrottle`.

  Run `pnpm --filter festival-verao-back test -- resultados`. Expected: FAIL.
- [ ] **Step 2:** Implemente. Run de novo. Expected: PASS.
- [ ] **Step 3: Commit** `feat(back): resultados validados com a mesma regra do front`

### Task 9: Fotos de capa e redes

**Files:**
- Create: `apps/backend/src/site/` (`site.module.ts`, `site.controller.ts`, `admin-site.controller.ts`,
  `site.service.ts`, `dtos/salvar-redes.dto.ts`, specs)
- Modify: `apps/backend/src/app.module.ts`

**Interfaces:**
- Produces:
  - `GET /fotos` → `FotoCapa[]` e `GET /redes` → `Redes`, os dois com `@SkipThrottle()`.
  - `PUT /admin/fotos/:chave` (multipart `arquivo` + `descricao`; a chave precisa estar em `CHAVES_FOTO_CAPA`, senão
    404) e `DELETE /admin/fotos/:chave` (volta para a foto padrão do site).
  - `PUT /admin/redes` com `{ instagram: string | null }` → `Redes`. Recusa o que não casar com
    `^[A-Za-z0-9._]{1,30}$` (já sem `@`), com a mensagem de `lerInstagram`. `null` ou vazio apaga a configuração.
    Tudo só para `ADMIN`.

- [ ] **Step 1: Testes.** `PUT /admin/fotos/home-falsa` dá 404; `instagram: "evil.com/x"` dá 400; `null` apaga a
  chave `instagram`; trocar a foto apaga a anterior; os dois controllers públicos têm `SkipThrottle`. Run
  `pnpm --filter festival-verao-back test -- site`. Expected: FAIL.
- [ ] **Step 2:** Implemente. Run de novo e a suíte toda (`pnpm --filter festival-verao-back test`). Expected: PASS.
- [ ] **Step 3: Commit** `feat(back): fotos de capa das páginas e Instagram da Secretaria`

### Task 10: Site lendo a API

**Files:**
- Create: `apps/frontend/src/lib/api/conteudo.ts` (+ `conteudo.test.ts`),
  `apps/frontend/src/app/arquivos/publicos/[nome]/route.ts`, `apps/frontend/src/lib/arquivos-publicos.ts`
  (+ teste)
- Modify: todas as páginas de `src/app/(site)` e componentes de `src/components/site` que importam conteúdo de
  `@/lib/dados` (lista: `grep -rln "lib/dados" src`), mais `src/components/ui/Selos.tsx`, `src/lib/fotos.ts`,
  `src/lib/redes.ts`, `next.config.ts`, `apps/frontend/.env.example`, `src/lib/dados.ts` e `src/lib/dados.test.ts`

**Interfaces:**
- Produces (`conteudo.ts`, todas com `'use cache'`, `cacheLife("minutes")` e a tag entre parênteses):
  - `buscarEventos(): Promise<Evento[]>` (`eventos`) e `buscarEventoPorSlug(slug): Promise<Evento | null>` (`eventos`);
  - `buscarModalidade(evento, modalidade): Promise<Modalidade | null>` (`eventos`);
  - `buscarProjetos()` e `buscarProjetoPorSlug(slug)` (`projetos`);
  - `buscarNoticias()` e `buscarNoticiaPorSlug(slug)` (`noticias`);
  - `buscarResultados(eventoSlug): Promise<Resultado[]>` (`resultados`);
  - `buscarFotosCapa(): Promise<Partial<Record<ChaveFotoCapa, FotoCapa>>>` (`fotos`);
  - `buscarRedes(): Promise<Redes>` (`redes`).

  Nas buscas por slug, 404 da API vira `null`; outros erros propagam (a tela de erro do site aparece).
- Produces: `nomeArquivoPublicoValido(nome: string): boolean` (`^[0-9a-f-]{36}\.webp$`), usado pelo Route Handler.
  O handler repassa `GET ${API_URL}/publico/arquivos/${nome}` com `Content-Type` e `Cache-Control` da API; nome
  inválido ⇒ 404 sem chamar a API.
- Produces (`src/lib/fotos.ts`): `FOTO_PADRAO: Record<"evento" | "projeto" | "noticia" | ChaveFotoCapa, string>`, com
  as fotos locais que as páginas usam hoje (`/fotos/eventos-wsl-de-cima.webp` etc.). Item sem imagem usa essa foto.
- `src/lib/redes.ts` perde `instagramSecretaria`; `AcompanheEvento` recebe o Instagram por prop vindo de
  `buscarRedes()`.
- Imagens vindas da API usam `<Image unoptimized>` (o back já entrega WebP redimensionado). `next.config.ts` perde os
  `remotePatterns` do picsum.

- [ ] **Step 1: Testes (Vitest, `fetch` mockado como em `api/conta.test.ts`).**
  - `buscarEventoPorSlug` devolve `null` em 404 e lança `ErroApi` em 500.
  - `buscarNoticias` chama `/noticias`.
  - `nomeArquivoPublicoValido` aceita um uuid `.webp` e recusa `../x.webp`, `a/b.webp`, `x.png` e `""`.

  Mocke `next/cache` (`cacheTag`, `cacheLife`) como função vazia. Run `pnpm --filter frontend test`. Expected: FAIL.
- [ ] **Step 2:** Implemente `conteudo.ts`, o util e o Route Handler. Run de novo. Expected: PASS.
- [ ] **Step 3:** Troque as páginas do site. Em cada uma:
  - `await connection()` e depois a busca;
  - tire o `generateStaticParams`;
  - `notFound()` quando a busca devolver `null`;
  - `TopoPagina` usa `fotos[chave]?.url ?? FOTO_PADRAO[chave]` e a descrição como `alt`.

  `TopoFestival` e `PaginaFestival` recebem o evento por prop. O bloco de pendências de inscrição do Festival continua
  lendo `dados.ts` (etapa 3). A página `/inscricao/[slug]/[categoria]` busca a modalidade e a categoria reais do
  Festival; o formulário continua de exemplo. Os helpers `vagasRestantes`, `totaisModalidade` e `unidadeVaga` saem de
  `dados.ts` e vão para `src/lib/portal.ts`, com os testes.
- [ ] **Step 4:** Apague de `dados.ts` o que ficou sem uso e ajuste `dados.test.ts`. Run
  `grep -rln "lib/dados" apps/frontend/src`. Expected: só arquivos de inscrição, convite, autorização,
  `minha-conta/(abas)/inscricoes`, `minha-conta/(abas)/page.tsx`, `minha-conta/inscricoes/[id]`, `PaginaFestival`,
  `PainelFestival`, `admin/(painel)/layout.tsx`, `admin/(painel)/page.tsx` e as páginas do painel de inscrições,
  documentos, lista de espera e relatórios.
- [ ] **Step 5:** Run `pnpm build` **sem a API rodando**. Expected: build verde. Depois, com `pnpm dev`, os seeds e o
  seed de exemplo, confira à mão:
  - home, `/eventos`, um evento, uma modalidade, `/projetos`, um projeto, `/noticias`, uma notícia, `/resultados`,
    `/resultados/copa-de-futsal-2026` e `/calendario` com dados;
  - com um banco só com o seed principal: home, `/projetos`, `/noticias`, `/resultados` e `/calendario` com texto de
    estado vazio, sem erro.
- [ ] **Step 6:** Run `pnpm --filter frontend test && pnpm --filter frontend lint`. Expected: PASS.
- [ ] **Step 7: Commit** `feat(front): site lê eventos, projetos, notícias, resultados, fotos e Instagram da API`

### Task 11: Painel salvando dados do evento, modalidades, categorias, projeto, resultados, fotos e redes

**Files:**
- Create: `apps/frontend/src/lib/api/painel.ts` (+ teste), `apps/frontend/src/app/admin/(painel)/acoes-conteudo.ts`
  (Server Actions)
- Modify: `src/components/admin/areaEvento.ts`, `FormularioDados.tsx`, `FormularioModalidade.tsx`,
  `EditorCategorias.tsx`, `GestaoCategorias.tsx`, `GestaoFotos.tsx`, `FormularioRedes.tsx`,
  `resultados/EditorResultados.tsx`, e as páginas `admin/(painel)/eventos/[evento]/{layout,dados,modalidades/**,
  categorias/**,resultados}`, `projetos/[projeto]`, `fotos` e `redes`

**Interfaces:**
- Consumes: `exigirAdmin()` e `lerToken("admin")` (etapa 1), `EstadoFormulario` (`src/lib/formulario.ts`).
- Produces (`painel.ts`, sem cache, sempre com token):
  - `listarEventosAdmin(token)`;
  - `buscarEventoAdmin(token, slug): Promise<Evento | null>` (procura na lista);
  - `listarResultadosAdmin(token, eventoSlug)`;
  - `buscarRedesAdmin()` = `buscarRedes`.
- Produces (ações, todas `(estado: EstadoFormulario, form: FormData) => Promise<EstadoFormulario>`):
  - `salvarEvento`, `salvarModalidade` (cria quando não vem `id`), `salvarCategoria` (idem), `removerCategoria`,
    `salvarProjeto`, `salvarFoto` (para a capa de evento, projeto, notícia ou página), `removerFotoCapa`,
    `salvarRedes`;
  - `salvarResultado(categoriaId: string, resultado: Resultado, publicado: boolean): Promise<EstadoFormulario>`.

  Cada uma lê o token, chama a API, devolve `{ erro }` com a mensagem da `ErroApi` e chama `updateTag` das tags
  afetadas.
- `FormularioDados` passa a receber `acao` e a usar `useActionState`. Some o aviso "Protótipo" de fotos, redes,
  resultados e dados. A situação do evento deixa de ser campo editável (é calculada) e vira texto. O mesmo vale para
  "Inscrições até".
- "Nova modalidade" (`modalidades/nova`) e o bloco de criar categoria **continuam** e passam a salvar. O que muda
  porque é da equipe de desenvolvimento:
  - em `FormularioModalidade`, a seção "Aparência no site" sai do formulário (na edição, vira uma prévia só de
    leitura com a cor e o ícone atuais e o texto "A aparência é definida pela equipe do site."); "Situação" vira
    texto (é calculada);
  - o botão de remover categoria chama `removerCategoria` com confirmação e mostra a mensagem do 409 quando houver
    inscrições;
  - não há botão de criar evento nem projeto em lugar nenhum do painel;
  - em `projetos/[projeto]`, as turmas continuam só para ver; "Dados do projeto" salva com `salvarProjeto`.

- [ ] **Step 1: Testes (Vitest).** `buscarEventoAdmin` devolve `null` para slug que não está na lista;
  `listarResultadosAdmin` chama `/admin/resultados?evento=` com o slug em `encodeURIComponent`. Run
  `pnpm --filter frontend test`. Expected: FAIL.
- [ ] **Step 2:** Implemente `painel.ts` e as ações. Run de novo. Expected: PASS.
- [ ] **Step 3:** Ligue as telas e tire o `generateStaticParams` de `admin/(painel)/eventos/[evento]/layout.tsx` e das
  páginas de modalidade e categoria. `areaEvento.eventoDaRota` passa a usar `buscarEventoAdmin`. A tela de fotos lista
  eventos, projetos, notícias (do painel) e as páginas de `CHAVES_FOTO_CAPA`, com o filtro "Páginas" a mais.
- [ ] **Step 4:** Confira à mão com `pnpm dev`, como admin Carla:
  1. editar o resumo do Festival e vê-lo em `/eventos` sem reiniciar nada;
  2. trocar a foto de capa de `/noticias`;
  3. salvar o Instagram e vê-lo em `/resultados/copa-de-futsal-2026`;
  4. publicar um resultado;
  5. criar a modalidade "Beach Tennis" no Festival com uma categoria de dupla e vê-la em
     `/eventos/festival-de-verao-2027` com a cor do rodízio; remover essa categoria (sem inscrições) e ver que some.

  Run `pnpm --filter frontend lint && pnpm --filter frontend build`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(painel): dados do evento, modalidades, categorias, resultados, fotos e redes salvam na API`

### Task 12: Notícias no painel e lista de eventos e projetos da API

**Files:**
- Create: `apps/frontend/src/app/admin/(painel)/noticias/page.tsx`, `noticias/nova/page.tsx`,
  `noticias/[noticia]/page.tsx`, `src/components/admin/FormularioNoticia.tsx`
- Modify: `admin/(painel)/page.tsx` (cards de eventos e projetos da API, com selo "Não publicado"; sem botão de criar
  evento ou projeto), `admin/(painel)/layout.tsx` e `BarraLateral.tsx` (eventos e projetos da API; item "Notícias"),
  `acoes-conteudo.ts` e `painel.ts` (`listarProjetosAdmin`, `listarNoticiasAdmin`, `salvarNoticia`, `removerNoticia`)

**Interfaces:**
- Consumes: componentes atuais do painel (`CabecalhoAdmin`, `FormularioDados`, classes de `src/lib/estilos.ts`).
- A tela de notícia segue o visual das existentes: título, data, resumo, corpo (textarea, um parágrafo por linha em
  branco), evento opcional (select dos eventos), "Publicada" e foto com descrição. Remover notícia pede confirmação
  antes (`<dialog>` ou o padrão de confirmação que o painel já tiver).
- Os contadores de documentos e lista de espera do layout continuam de `dados.ts` (etapa 5).

- [ ] **Step 1:** Implemente as ações novas e as telas.
- [ ] **Step 2:** Confira à mão: criar uma notícia em rascunho (não aparece em `/noticias`), publicar (aparece na
  home), remover. Run `pnpm --filter frontend lint && pnpm --filter frontend build`. Expected: PASS.
- [ ] **Step 3: Commit** `feat(painel): notícias e lista de eventos e projetos vindas da API`

### Task 13: Testes de tela, documentação e verificação final

**Files:**
- Modify: `apps/frontend/e2e/portal.spec.ts`, `festival.spec.ts`, `resultados.spec.ts`, `admin.spec.ts`,
  `acessibilidade.spec.ts`; `scripts/e2e-api.mjs` (o `db:seed:exemplo` já roda, agora com conteúdo); `CLAUDE.md`,
  `docs/roadmap.md`, `docs/operacao.md`, `.env.example`, `apps/frontend/.env.example`, `deploy/README.md` (nginx pode servir
  `PUBLIC_STORAGE_PATH` direto em `/arquivos/publicos/`)

- [ ] **Step 1:** Ajuste os specs existentes aos dados do seed + seed de exemplo: as modalidades do Festival agora são
  as do seed do back (Altinha, Futmesa, Futevôlei…), e não as do protótipo. Adicione:
  - `admin.spec.ts`: Carla cria uma notícia publicada com título único (`Date.now()`) e a vê em `/noticias`; Carla
    salva o Instagram e o link aparece em `/resultados/copa-de-futsal-2026` com `href` em `https://www.instagram.com/`;
  - `portal.spec.ts`: `/arquivos/publicos/..%2Fx.webp` responde 404.

  Axe continua em todas as páginas que já checava, mais `/admin/noticias` e `/admin/noticias/nova`.
- [ ] **Step 2:** Run `pnpm --filter frontend test:e2e`. Expected: PASS nos projetos computador e celular.
- [ ] **Step 3:** Atualize os documentos:
  - `CLAUDE.md`: endpoints novos, variáveis `PUBLIC_STORAGE_PATH`/`PUBLIC_FILES_URL`, a regra "sem busca no build"
    (`connection()`), as tags de cache, o que ainda usa `dados.ts` e **como criar um evento ou projeto novo**
    (arquivo de dados em `prisma/conteudo/`, linha no seed, card e página própria no front se precisar,
    `pnpm db:seed`; o painel não cria evento nem projeto, mas cria modalidades e categorias dentro deles) e como
    mudar a aparência de uma modalidade criada pelo painel (entrada dela no arquivo de dados do evento);
  - `docs/operacao.md`: o passo a passo de publicar um evento novo em produção (deploy + `db:seed`), com o aviso de
    que o seed não sobrescreve o que a organização editou;
  - `docs/roadmap.md`: etapa 2 em "Feito";
  - `.env.example`: as variáveis novas.

  Nota: ficaram de fora deste plano o `GET /calendario` (o calendário é montado de `GET /eventos`, que já traz as
  modalidades com `dataISO`), o `exigeModelo` de `TipoDocumento` (só é usado pela inscrição, na etapa 3) e os
  documentos exigidos da turma (só são usados pela matrícula, na etapa 4). Registre isso no `roadmap.md`.
- [ ] **Step 4:** Run `pnpm build && pnpm test && pnpm lint && pnpm test:scripts && pnpm audit --prod` na raiz.
  Expected: tudo verde; cole a saída no resumo final.
- [ ] **Step 5: Commit** `docs: etapa 2 (conteúdo público) no CLAUDE.md, roadmap e exemplos de ambiente`
