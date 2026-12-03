# Portal de Esporte e Lazer — Fase 1 (redesign) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar o front do Festival de Verão no portal da Secretaria de Esporte e Lazer de Saquarema: identidade da Prefeitura, home mista e páginas de eventos (com o Festival dentro), projetos, notícias, calendário e resultados, tudo com dados de exemplo.

**Architecture:** As páginas continuam lendo dados de exemplo de `src/lib/dados.ts`, no formato de `src/lib/tipos.ts` (contrato com o back-end). A lógica de seleção e ordenação (destaque, inscrições abertas, agenda, datas) fica em funções puras em `src/lib/portal.ts`, testadas com Vitest. O Festival vira um `Evento` entre outros; a home atual vira a página dele e mantém a identidade rosa. O resto do portal usa a identidade da Prefeitura.

**Tech Stack:** Next.js 16.4.6 (App Router, `cacheComponents: true`), React 19.3, Tailwind 4.3, TypeScript 5, Vitest (novo).

**Spec:** `docs/superpowers/specs/2026-12-03-portal-esporte-lazer-design.md`

## Global Constraints

- Antes de escrever código no front, ler `apps/frontend/AGENTS.md` e o guia relevante em `apps/frontend/node_modules/next/dist/docs/`. Rotas dinâmicas recebem `params` e `searchParams` como `Promise` (tipo global `PageProps<"/rota">`).
- Com `cacheComponents: true`, componente que lê `searchParams` fica dentro de `<Suspense>` (ver `node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md`).
- Textos, nomes de arquivos, funções e comentários em pt-BR.
- Celular primeiro; toda página nova precisa funcionar em 375 px de largura.
- Contraste mínimo AA (4,5:1) para texto normal. Animações respeitam `prefers-reduced-motion`.
- Cores da Prefeitura (tiradas de `public/marca/prefeitura-saquarema.png`): `--color-azul: #2f6fb3`, `--color-azul-escuro: #1f4f86`, `--color-azul-claro: #e6f0fa`, `--color-verde: #2eaa5c`, `--color-verde-escuro: #1d7a42`, `--color-verde-claro: #e5f6ec`. Texto branco só sobre `azul`, `azul-escuro` e `verde-escuro`.
- As cores do Festival (rosa, roxo, ondas, `DivisoriaOnda`, `AberturaInicio`) só aparecem nas páginas do Festival.
- Slug do Festival: `festival-de-verao-2027`.
- Datas no contrato em ISO `AAAA-MM-DD`. Formatação sem `Date`/`Intl` (evita fuso e diferença servidor × navegador).
- Fora desta fase: inscrição/matrícula nas novas rotas, perfil, painel admin, `DocumentoExigido` e `origem` em `InscricaoParticipante` (fases 2 a 4 do spec).
- Trabalhar na branch `feat/portal-esporte-lazer`, criada a partir da `main` atualizada.
- Antes de cada commit: `pnpm build && pnpm test && pnpm lint` na raiz; conferir `git status` (nada de `.env`, `.next/`, `node_modules/`).

## Review Focus

1. Mês sem eventos no calendário (ex.: `?mes=4`) → mensagem "Nenhum evento em abril.", nunca lista vazia muda. (Task 8)
2. Filtros inválidos na URL do calendário (`?mes=13`, `?mes=abc`, `?modalidade=xyz`) → filtro ignorado, mostra tudo, sem erro. (Task 1 `lerFiltroAgenda`, Task 8)
3. Slug inexistente em `/eventos/x`, `/eventos/festival-de-verao-2027/x`, `/projetos/x`, `/noticias/x`, `/resultados/x` → página 404 do Next (`notFound()`). (Tasks 4, 6, 7, 9)
4. Data `2027-01-09` aparece "9 de janeiro de 2027" em qualquer fuso (sem virar dia 8). (Task 1 `formatarData`)
5. Links antigos já divulgados (`/modalidades`, `/modalidades/surf`) continuam funcionando por redirecionamento permanente. (Task 4)

---

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `apps/frontend/vitest.config.ts` (novo) | Vitest em ambiente node, alias `@` → `src` |
| `apps/frontend/src/lib/tipos.ts` | Contrato: `Evento`, `Modalidade` (com evento e data), `Projeto`, `Turma`, `Noticia`, `Resultado` |
| `apps/frontend/src/lib/portal.ts` (novo) | Funções puras do portal (busca, ordenação, destaque, inscrições abertas, agenda, datas) |
| `apps/frontend/src/lib/portal.test.ts` (novo) | Testes das funções acima |
| `apps/frontend/src/lib/dados.ts` | Dados de exemplo: `festival`, `eventos`, `projetos`, `noticias`, `resultados` |
| `apps/frontend/src/lib/dados.test.ts` (novo) | Integridade dos dados de exemplo |
| `apps/frontend/src/app/globals.css` | Cores da Prefeitura |
| `apps/frontend/src/app/layout.tsx` | Título e descrição do portal |
| `apps/frontend/src/components/site/Cabecalho.tsx` | Cabeçalho único do portal |
| `apps/frontend/src/components/site/Rodape.tsx` | Rodapé da Secretaria |
| `apps/frontend/src/components/site/eventos/*` (novo) | `CardEvento`, `PaginaFestival`, `PaginaEvento` |
| `apps/frontend/src/app/(site)/eventos/**` (novo) | Lista, evento, modalidade |
| `apps/frontend/src/components/site/portal/*` (novo) | `DestaqueEvento`, `CardInscricaoAberta`, `ListaNoticias`, `AtalhosPortal` |
| `apps/frontend/src/app/(site)/page.tsx` | Home mista |
| `apps/frontend/src/app/(site)/projetos/**`, `noticias/**`, `calendario/page.tsx`, `resultados/**` (novos) | Seções do portal |
| `apps/frontend/next.config.ts` | Redirecionamentos das rotas antigas |
| `CLAUDE.md`, `docs/roadmap.md` | Documentação atualizada |

---

### Task 1: Vitest, contrato e funções do portal

**Files:**
- Create: `apps/frontend/vitest.config.ts`, `apps/frontend/src/lib/portal.ts`, `apps/frontend/src/lib/portal.test.ts`
- Modify: `apps/frontend/package.json` (script `"test": "vitest run"`, devDependency `vitest`), `apps/frontend/src/lib/tipos.ts`

**Interfaces:**
- Produces (em `tipos.ts`):
  ```ts
  export type SituacaoEvento = "aberto" | "em_breve" | "encerrado";
  export interface IdentidadeVisual { corPrincipal: string; corTexto: string; logo?: string }
  export interface Evento {
    id: string; slug: string; nome: string; edicao: string; resumo: string;
    periodo: string; local: string; inscricoesAte: string;
    dataInicio: string; dataFim: string; // ISO
    situacao: SituacaoEvento; destaque?: boolean; identidade?: IdentidadeVisual;
    modalidades: Modalidade[];
  }
  // Modalidade ganha: eventoSlug: string; dataISO: string;
  export interface Turma {
    id: string; nome: string; diasSemana: string[]; horario: string; local: string;
    faixaEtaria: string; vagas: number; inscritos: number; listaEspera: number; matriculasAbertas: boolean;
  }
  export interface Projeto {
    id: string; slug: string; nome: string; resumo: string; descricao: string; publico: string;
    responsavel: string; contatoWhatsapp: string; icone: NomeIcone; turmas: Turma[];
  }
  export interface Noticia { slug: string; titulo: string; dataISO: string; resumo: string; paragrafos: string[]; eventoSlug?: string }
  export interface Resultado { eventoSlug: string; modalidadeSlug: string; categoria: string; classificacao: { posicao: number; nome: string }[] }
  ```
- Produces (em `portal.ts`):
  ```ts
  export function buscarEvento(eventos: Evento[], slug: string): Evento | undefined
  export function buscarModalidadeDoEvento(evento: Evento, slug: string): Modalidade | undefined
  export function hrefModalidade(m: Modalidade): string            // `/eventos/${m.eventoSlug}/${m.slug}`
  export function ordenarEventos(eventos: Evento[]): Evento[]
  export function eventoEmDestaque(eventos: Evento[]): Evento | undefined
  export interface ItemInscricaoAberta { tipo: "evento" | "projeto"; slug: string; titulo: string; subtitulo: string; href: string; vagasRestantes: number }
  export function inscricoesAbertas(eventos: Evento[], projetos: Projeto[]): ItemInscricaoAberta[]
  export interface FiltroAgenda { mes?: number; modalidade?: string }
  export function lerFiltroAgenda(busca: { mes?: string | string[]; modalidade?: string | string[] }, chavesValidas: string[]): FiltroAgenda
  export function chaveModalidade(nome: string): string
  export interface ItemAgenda { dataISO: string; titulo: string; evento: string; local: string; href: string; chave: string }
  export function agenda(eventos: Evento[], filtro: FiltroAgenda): ItemAgenda[]
  export function noticiasRecentes(noticias: Noticia[], quantidade: number): Noticia[]
  export function formatarData(iso: string): string   // "9 de janeiro de 2027"
  export function formatarDataCurta(iso: string): string // "9/1"
  export const nomesMeses: readonly string[]           // ["janeiro", ..., "dezembro"]
  ```

- [ ] **Step 1: Instalar Vitest e configurar**

`pnpm --filter frontend add -D vitest`; `vitest.config.ts` com `test.environment: "node"`, `test.include: ["src/**/*.test.ts"]` e `resolve.alias: { "@": path.resolve(__dirname, "src") }`. Script `"test": "vitest run"` no `package.json` do front. Rodar `pnpm audit` e registrar o resultado no commit se houver alerta.

- [ ] **Step 2: Escrever os testes que falham em `portal.test.ts`**

Montar fixtures pequenas no próprio arquivo (2 eventos, 1 projeto). Testes e asserções:

```ts
test("formatarData não sofre com fuso", () => expect(formatarData("2027-01-09")).toBe("9 de janeiro de 2027"));
test("formatarDataCurta", () => expect(formatarDataCurta("2027-01-09")).toBe("9/1"));
test("chaveModalidade tira acento e espaço", () => expect(chaveModalidade("Vôlei de Praia")).toBe("volei-de-praia"));
test("hrefModalidade", () => expect(hrefModalidade({ ...surf, eventoSlug: "festival-de-verao-2027", slug: "surf" })).toBe("/eventos/festival-de-verao-2027/surf"));
test("ordenarEventos: abertos, depois em breve por data crescente, depois encerrados do mais recente", ...);
test("eventoEmDestaque prefere destaque não encerrado; sem destaque, primeiro aberto; sem abertos, undefined", ...);
test("inscricoesAbertas ignora evento encerrado e em breve, e projeto sem turma com matrícula aberta", ...);
test("inscricoesAbertas soma vagas restantes só de modalidades com situacao 'aberta'", ...);
test("agenda ordena por data e filtra por mês e por chave de modalidade", ...);
test("lerFiltroAgenda ignora mes fora de 1..12, mes não numérico e modalidade fora das chaves válidas", () => {
  expect(lerFiltroAgenda({ mes: "13" }, [])).toEqual({});
  expect(lerFiltroAgenda({ mes: "abc" }, [])).toEqual({});
  expect(lerFiltroAgenda({ mes: "1", modalidade: "xyz" }, ["surf"])).toEqual({ mes: 1 });
  expect(lerFiltroAgenda({ mes: ["2", "3"], modalidade: "surf" }, ["surf"])).toEqual({ mes: 2, modalidade: "surf" });
});
test("noticiasRecentes ordena da mais nova e corta na quantidade", ...);
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `pnpm --filter frontend test`
Expected: FAIL (módulo `./portal` não existe)

- [ ] **Step 4: Atualizar `tipos.ts` e implementar `portal.ts`**

`formatarData`: dividir a string ISO, nunca `new Date`. `agenda`: um item por modalidade de cada evento, `titulo` = nome da modalidade, `evento` = nome do evento, `href` = `hrefModalidade`, `chave` = `chaveModalidade(modalidade.nome)`. Remover `Evento` antigo de `tipos.ts` (substituído pelo novo).

- [ ] **Step 5: Rodar e ver passar**

Run: `pnpm --filter frontend test`
Expected: PASS (todos)

- [ ] **Step 6: Commit**

```bash
git add apps/frontend/package.json apps/frontend/vitest.config.ts apps/frontend/src/lib/tipos.ts apps/frontend/src/lib/portal.ts apps/frontend/src/lib/portal.test.ts pnpm-lock.yaml
git commit -m "feat(front): contrato do portal e funções de eventos, agenda e datas"
```

(O build pode quebrar até a Task 2 por causa do `Evento` novo; rodar só `test` aqui.)

---

### Task 2: Dados de exemplo do portal

**Files:**
- Modify: `apps/frontend/src/lib/dados.ts`, `apps/frontend/src/components/site/Rodape.tsx` (trocar `evento` por `festival`), `apps/frontend/src/app/(site)/page.tsx` (idem)
- Create: `apps/frontend/src/lib/dados.test.ts`

**Interfaces:**
- Consumes: tipos da Task 1.
- Produces: `festival: Evento`, `eventos: Evento[]`, `projetos: Projeto[]`, `noticias: Noticia[]`, `resultados: Resultado[]`, `buscarProjeto(slug): Projeto | undefined`, `buscarNoticia(slug): Noticia | undefined`, `resultadosDoEvento(eventoSlug): Resultado[]`. O export `evento` deixa de existir; `modalidades` continua exportado (= `festival.modalidades`) para as telas antigas.

- [ ] **Step 1: Escrever `dados.test.ts` (falha)**

```ts
test("slugs de eventos, projetos e notícias são únicos", ...);
test("toda modalidade aponta para o evento que a contém", () => eventos.forEach(e => e.modalidades.forEach(m => expect(m.eventoSlug).toBe(e.slug))));
test("todas as datas são ISO válidas", ...); // /^\d{4}-\d{2}-\d{2}$/ em dataInicio, dataFim, dataISO
test("o Festival existe com o slug festival-de-verao-2027 e está em destaque", ...);
test("há pelo menos um evento em breve, um encerrado com resultados e três projetos", ...);
```

- [ ] **Step 2: Rodar e ver falhar** — `pnpm --filter frontend test` → FAIL (`eventos` não exportado)

- [ ] **Step 3: Implementar os dados**

- `festival`: as modalidades atuais com `eventoSlug: "festival-de-verao-2027"` e `dataISO` pelo calendário real quando a modalidade existe (Futevôlei `2027-01-09`, Vôlei `2027-01-16`, Beach tennis `2027-01-22`, Surf `2027-01-30`, Canoa `2027-01-31`; as demais, datas de janeiro coerentes). `dataInicio: "2027-01-09"`, `dataFim: "2027-01-31"`, `situacao: "aberto"`, `destaque: true`, `identidade: { corPrincipal: "#ec1270", corTexto: "#ffffff", logo: "/marca/logo-festival.png" }`.
- Mais dois eventos fictícios: um `em_breve` (ex.: corrida de rua em 2027-03) sem `identidade`, e um `encerrado` (ex.: copa de futsal em 2026-10) com `resultados`.
- Três projetos (ex.: escolinha de surf, vôlei de praia infantil, ginástica 60+), com 2 turmas cada; pelo menos uma turma lotada e uma com `matriculasAbertas: false`.
- Quatro notícias com datas de novembro e dezembro de 2026, uma ligada ao Festival.

- [ ] **Step 4: Rodar testes e build**

Run: `pnpm --filter frontend test && pnpm --filter frontend build`
Expected: PASS e build sem erro

- [ ] **Step 5: Commit** — `git commit -m "feat(front): dados de exemplo de eventos, projetos, notícias e resultados"`

---

### Task 3: Identidade da Prefeitura no cabeçalho e no rodapé

**Files:**
- Modify: `apps/frontend/src/app/globals.css` (cores de Global Constraints no `@theme`), `apps/frontend/src/app/layout.tsx`, `apps/frontend/src/components/site/Cabecalho.tsx`, `apps/frontend/src/components/site/Rodape.tsx`

**Interfaces:**
- Consumes: nada novo.
- Produces: classes Tailwind `bg-azul`, `text-azul-escuro`, `bg-verde-claro` etc., usadas nas tasks seguintes.

- [ ] **Step 1: Metadados** — `title: { default: "Esporte e Lazer Saquarema", template: "%s | Esporte e Lazer Saquarema" }`, descrição "Portal da Secretaria de Esporte e Lazer de Saquarema: eventos, projetos, escolinhas e inscrições.".
- [ ] **Step 2: Cabeçalho único** — fundo branco, logo da Prefeitura + texto "Esporte e Lazer"; links: Início `/`, Eventos `/eventos`, Projetos `/projetos`, Calendário `/calendario`, Resultados `/resultados`, Notícias `/noticias`; botão "Minha conta" `/minha-conta` em `bg-azul`. Remover a variante rosa e a da home; manter o menu de celular atual e a regra `ativo()`.
- [ ] **Step 3: Rodapé da Secretaria** — sem ondas nem `DivisoriaOnda`; fundo `azul-escuro`, texto branco: nome da Secretaria, links das seções, "Área administrativa", logo da Prefeitura (sobre fundo branco arredondado para manter as cores). Remover a linha "Protótipo visual com dados fictícios" só quando houver API (manter por ora).
- [ ] **Step 4: Verificar** — `pnpm --filter frontend lint && pnpm --filter frontend build`; abrir `/` e `/minha-conta` no `pnpm dev` em 375 px e 1440 px; menu de celular abre e fecha.
- [ ] **Step 5: Commit** — `git commit -m "feat(front): identidade da Prefeitura no cabeçalho e no rodapé"`

---

### Task 4: Eventos e o Festival como evento

**Files:**
- Create: `apps/frontend/src/app/(site)/eventos/page.tsx`, `.../eventos/[evento]/page.tsx`, `.../eventos/[evento]/[modalidade]/page.tsx`, `apps/frontend/src/components/site/eventos/CardEvento.tsx`, `.../eventos/PaginaFestival.tsx`, `.../eventos/PaginaEvento.tsx`
- Delete: `apps/frontend/src/app/(site)/modalidades/page.tsx`, `.../modalidades/[slug]/page.tsx`
- Modify: `apps/frontend/next.config.ts`; links para `/modalidades` em `CardModalidade.tsx`, `inicio/FaixaModalidades.tsx`, `FormularioInscricao.tsx:394`, `RespostaConvite.tsx:49`, `minha-conta/page.tsx:51`, `minha-conta/inscricoes/[id]/page.tsx:233`, `inscricao/[slug]/[categoria]/page.tsx:26-27`

**Interfaces:**
- Consumes: `buscarEvento`, `buscarModalidadeDoEvento`, `hrefModalidade`, `ordenarEventos` (Task 1); `eventos`, `festival` (Task 2).
- Produces: `CardEvento({ evento }: { evento: Evento })`, usado na home (Task 5).

- [ ] **Step 1: `/eventos`** — `ordenarEventos(eventos)` em três grupos com título ("Inscrições abertas", "Em breve", "Encerrados"); `CardEvento` mostra nome, período, local, situação; faixa de cor `identidade.corPrincipal` quando houver, senão `azul`.
- [ ] **Step 2: `/eventos/[evento]`** — `generateStaticParams` de `eventos`; `notFound()` se não achar. Festival → `PaginaFestival` (o JSX atual da home, com `AberturaInicio`, topo rosa com ondas, `FaixaModalidades`, cards de modalidades com `id="modalidades"`, "Como funciona"); botões "Inscreva-se" apontam para `#modalidades`. Demais → `PaginaEvento` (cabeçalho com a cor da identidade ou `azul`, resumo, lista de modalidades com `CardModalidade`). Se o evento estiver `encerrado` e tiver resultados, link para `/resultados/[evento]`.
- [ ] **Step 3: `/eventos/[evento]/[modalidade]`** — mover o conteúdo de `modalidades/[slug]/page.tsx`, com breadcrumb "Eventos › {evento} › {modalidade}"; `generateStaticParams` com todos os pares; `notFound()` para evento ou modalidade inexistente. Links de inscrição continuam em `/inscricao/[slug]/[categoria]` (fase 2).
- [ ] **Step 4: Trocar os links antigos** — `/modalidades/${m.slug}` → `hrefModalidade(m)`; `/modalidades` → `/eventos/festival-de-verao-2027#modalidades` no contexto do Festival (formulário, breadcrumb da inscrição, detalhe da inscrição) e `/eventos` nos demais (minha conta, convite).
- [ ] **Step 5: Redirecionamentos** em `next.config.ts` (`redirects()`, `permanent: true`): `/modalidades` → `/eventos/festival-de-verao-2027`, `/modalidades/:slug` → `/eventos/festival-de-verao-2027/:slug`.
- [ ] **Step 6: Verificar**

Run: `pnpm --filter frontend build && pnpm --filter frontend start` e, noutro terminal:
`curl -sI localhost:3000/modalidades/surf | grep -i location` → `/eventos/festival-de-verao-2027/surf`;
`curl -s -o /dev/null -w "%{http_code}" localhost:3000/eventos/nao-existe` → `404`;
`curl -s -o /dev/null -w "%{http_code}" localhost:3000/eventos/festival-de-verao-2027/nao-existe` → `404`.
`grep -rn '"/modalidades' apps/frontend/src` → nada fora de `app/admin` e `components/admin`.

- [ ] **Step 7: Commit** — `git commit -m "feat(front): eventos do portal, com o Festival como evento e redirecionamento das rotas antigas"`

---

### Task 5: Home mista

**Files:**
- Modify: `apps/frontend/src/app/(site)/page.tsx` (reescrever; o conteúdo antigo já está em `PaginaFestival`)
- Create: `apps/frontend/src/components/site/portal/DestaqueEvento.tsx`, `CardInscricaoAberta.tsx`, `ListaNoticias.tsx`, `AtalhosPortal.tsx`

**Interfaces:**
- Consumes: `eventoEmDestaque`, `inscricoesAbertas`, `noticiasRecentes`, `formatarDataCurta` (Task 1); `eventos`, `projetos`, `noticias` (Task 2).
- Produces: `ListaNoticias({ noticias }: { noticias: Noticia[] })`, reutilizado em `/noticias` (Task 7).

- [ ] **Step 1: Montar a home na ordem do spec** — `DestaqueEvento` (cor e logo da identidade do evento, nome, período, botão "Inscreva-se" → `/eventos/[slug]`); faixa "Inscrições abertas" com `CardInscricaoAberta` (rolagem horizontal no celular, grade no computador, "Lista de espera" quando `vagasRestantes === 0`); grade `lg:grid-cols-[1fr_320px]` com `ListaNoticias` (5 mais recentes, "Ver todas" → `/noticias`) e `AtalhosPortal` (Calendário, Projetos e escolinhas, Resultados, Minha conta; cada um com ícone e cor da Prefeitura, alternando `azul` e `verde-escuro`). No celular os atalhos vêm antes das notícias (`order`).
- [ ] **Step 2: Sem destaque** — se `eventoEmDestaque` devolver `undefined`, a home começa pela faixa de inscrições abertas (sem bloco vazio).
- [ ] **Step 3: Verificar** — `pnpm --filter frontend lint && pnpm --filter frontend build`; conferir `/` em 375 px e 1440 px.
- [ ] **Step 4: Commit** — `git commit -m "feat(front): home do portal com destaque, inscrições abertas, notícias e atalhos"`

---

### Task 6: Projetos e escolinhas

**Files:**
- Create: `apps/frontend/src/app/(site)/projetos/page.tsx`, `.../projetos/[projeto]/page.tsx`

**Interfaces:**
- Consumes: `projetos`, `buscarProjeto` (Task 2).

- [ ] **Step 1: `/projetos`** — cards com ícone, nome, público, resumo, total de turmas e selo "Matrículas abertas" quando alguma turma tiver `matriculasAbertas`.
- [ ] **Step 2: `/projetos/[projeto]`** — `generateStaticParams`; `notFound()` se não achar; descrição, responsável, contato (link `https://wa.me/<contatoWhatsapp>`); tabela/cards de turmas (dias, horário, local, idade, vagas restantes). Botão por turma: "Matrículas em breve" desabilitado (matrícula é fase 2), "Lista de espera" no texto quando lotada.
- [ ] **Step 3: Verificar** — build + `curl ... /projetos/nao-existe` → `404`.
- [ ] **Step 4: Commit** — `git commit -m "feat(front): páginas de projetos e escolinhas com turmas"`

---

### Task 7: Notícias

**Files:**
- Create: `apps/frontend/src/app/(site)/noticias/page.tsx`, `.../noticias/[noticia]/page.tsx`

**Interfaces:**
- Consumes: `ListaNoticias` (Task 5), `noticiasRecentes`, `formatarData` (Task 1), `noticias`, `buscarNoticia` (Task 2).

- [ ] **Step 1: `/noticias`** — todas, da mais nova para a mais antiga, com `ListaNoticias`.
- [ ] **Step 2: `/noticias/[noticia]`** — `generateStaticParams`; `notFound()`; título, data por extenso, parágrafos; se `eventoSlug`, link "Ver o evento".
- [ ] **Step 3: Verificar** — build + `curl ... /noticias/nao-existe` → `404`.
- [ ] **Step 4: Commit** — `git commit -m "feat(front): notícias da Secretaria"`

---

### Task 8: Calendário

**Files:**
- Create: `apps/frontend/src/app/(site)/calendario/page.tsx`

**Interfaces:**
- Consumes: `agenda`, `lerFiltroAgenda`, `chaveModalidade`, `formatarData`, `nomesMeses` (Task 1); `eventos` (Task 2).

- [ ] **Step 1: Página** — topo estático (título e texto) fora do `<Suspense>`; dentro, componente async que lê `searchParams`, chama `lerFiltroAgenda` (chaves válidas = chaves de todas as modalidades) e `agenda`. Filtros como links (`<Link href="/calendario?mes=1">`), sem JavaScript no cliente: 12 meses + "Todos" e as modalidades + "Todas"; o filtro ativo fica destacado e com `aria-current="true"`. Itens agrupados por mês, com data, modalidade, evento, local e link.
- [ ] **Step 2: Lista vazia** — se `agenda` devolver `[]`, mostrar "Nenhum evento em {mês}." (ou "Nenhum evento para esse filtro.") e link "Ver todos".
- [ ] **Step 3: Verificar** — `pnpm --filter frontend build` sem erro de dado não cacheado fora de Suspense; com `start`: `/calendario?mes=13` e `/calendario?mes=abc` respondem 200 e listam tudo; `/calendario?mes=4` mostra "Nenhum evento em abril.".
- [ ] **Step 4: Commit** — `git commit -m "feat(front): calendário de eventos com filtro por mês e modalidade"`

---

### Task 9: Resultados e documentação

**Files:**
- Create: `apps/frontend/src/app/(site)/resultados/page.tsx`, `.../resultados/[evento]/page.tsx`
- Modify: `CLAUDE.md` (fica fora do git: atualizar só o arquivo local; domínio, rotas do front, Vitest em "Testes"), `docs/roadmap.md` (versionado) (fase 1 feita, fases 2 a 4 e a pendência dos dependentes)

**Interfaces:**
- Consumes: `eventos`, `buscarEvento`, `resultadosDoEvento` (Tasks 1 e 2).

- [ ] **Step 1: `/resultados`** — eventos `encerrado` que têm resultados, do mais recente para o mais antigo; mensagem "Ainda não há resultados publicados." se nenhum.
- [ ] **Step 2: `/resultados/[evento]`** — `generateStaticParams` dos eventos com resultados; `notFound()` para evento inexistente ou sem resultados; tabela por modalidade e categoria (posição, nome), pódio (1º a 3º) destacado.
- [ ] **Step 3: Documentação** — atualizar `CLAUDE.md` e `docs/roadmap.md` como listado acima.
- [ ] **Step 4: Verificação final na raiz**

Run: `pnpm build && pnpm test && pnpm lint`
Expected: tudo passa (backend 63 testes + testes do front)

- [ ] **Step 5: Commit** — `git commit -m "feat(front): resultados dos eventos e documentação do portal"`
