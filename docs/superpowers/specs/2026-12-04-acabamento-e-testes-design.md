# Acabamento visual, fotos no admin e testes do front

Data: 2026-12-04. Branch: `feat/acabamento-e-testes` (parte de `feat/festival-visual-original`, que ainda não está
na `main`, porque mexe nas páginas do Festival).

## Por quê

O portal está visualmente pronto, mas faltam acabamentos (páginas do Festival sem a identidade própria, nenhuma tela de
carregando, erro ou 404 própria, sem busca nem filtro) e não há nenhum teste que abra o site como um usuário. Antes de
ligar o front à API, queremos o visual fechado e uma rede de proteção contra quebra.

As fotos reais vão vir da Secretaria. Quem vai trocá-las é a organização, pelo painel; por enquanto as fotos continuam
fictícias.

## Escopo

1. **Fotos no admin** (`/admin/fotos`): lista tudo o que tem foto no portal (eventos, projetos e notícias), com a foto
   atual. Em cada item, a organização escolhe uma nova foto (JPG, PNG ou WebP, até 5 MB), vê a prévia, escreve a
   descrição da foto (texto alternativo, obrigatório, até 160 caracteres) e salva. Como ainda não há API, salvar só
   marca o item como "pronto para enviar" e avisa que é protótipo. A validação fica numa função pura testada
   (`src/lib/fotos.ts`). Item novo "Fotos do site" na barra lateral.
2. **Festival nas páginas internas**: a página de modalidade do Festival e a de inscrição usam a identidade do Festival
   (escopo `.tema-festival`, topo rosa com ondas e Lilita). Os outros eventos continuam com o visual do portal.
3. **Carregando, erro e 404**: `loading.tsx`, `error.tsx` e `not-found.tsx` no site e no painel, com a identidade da
   Prefeitura, mensagem clara e um caminho de volta.
4. **Busca e filtros**: busca por texto nas notícias (título e resumo, sem diferenciar acento nem maiúscula); filtro de
   projetos por texto, local das turmas e "só com matrícula aberta". Funções puras testadas em `src/lib/portal.ts`.
5. **Testes de tela** (Playwright, só Chromium) sobre o build de produção: home, navegação principal, página do
   Festival, modalidade, inscrição, busca de notícias, filtro de projetos, login do admin, página de fotos e 404.
   **Acessibilidade**: axe (`@axe-core/playwright`) nas páginas principais, falhando em problema sério ou crítico.

## Fora do escopo

- Envio real das fotos (depende da API e do storage do back). O ponto de ligação fica marcado no código.
- Fotos reais (vêm da Secretaria).
- Lighthouse/desempenho automatizado: fica a checagem manual descrita no `CLAUDE.md`.

## Decisões

- Validação de arquivo por função pura em vez de Zod: é só tipo e tamanho; não vale uma dependência nova no front.
- Busca e filtros no cliente (os dados são poucos e já estão na página); quando vier da API, a busca pode ir para a query.
- Testes de tela rodam contra `next start` (build de produção), que é o que vai ao ar e evita o CSS velho do dev.
