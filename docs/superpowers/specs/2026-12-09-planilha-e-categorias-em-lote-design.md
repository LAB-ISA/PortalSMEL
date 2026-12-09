# Planilha do evento e categorias em lote (Fase 2, bloco 1)

Itens 20 e 18 do `docs/plano-melhorias.md`.

## Por quê
- **20.** A exportação é por categoria: para montar a planilha do Festival (68 categorias), a organização baixa 68
  arquivos e junta à mão.
- **18.** Criar as categorias de uma modalidade é um formulário por categoria, repetindo idade, atletas e vagas a cada
  vez. O surf tem 10 categorias quase iguais.

## Objetivos
- **Planilha do evento:** um botão em Relatórios baixa um CSV único do evento, com todas as inscrições (menos as
  canceladas). Tem as mesmas colunas do CSV por categoria, mais Modalidade e Categoria na frente. O gestor recebe só
  as modalidades dele.
- **Várias categorias de uma vez:** no formulário de nova categoria, o campo Nome aceita uma categoria por linha (até
  30). Todas nascem com os mesmos gênero, idades, atletas e vagas. É tudo ou nada: com nome repetido na lista ou já
  existente, nenhuma é criada e a mensagem diz qual nome deu problema.
- **Duplicar:** cada cartão de categoria ganha "Duplicar", que preenche o formulário de nova categoria com os ajustes
  dela e o nome "<nome> (cópia)". Ainda é preciso clicar em criar.

## Fora do escopo
Planilha em .xlsx (o CSV com BOM abre direto no Excel, como o de hoje). Editar várias categorias de uma vez.

## Abordagens
1. **Endpoint de lote no back, com transação (escolhida).** É tudo ou nada e uma chamada só.
2. Front chamando o POST de uma categoria N vezes. Uma falha no meio deixaria metade criada.

## Desenho
- **Back:**
  - `GET /admin/eventos/:slug/exportar` (admin e gestor) devolve `inscritos-<slug>.csv`. As linhas por inscrição
    saem de uma função comum com `exportarCategoriaCsv`.
  - `POST /admin/modalidades/:modalidadeId/categorias/lote` recebe `{ nomes: string[], genero, atletasMin,
    atletasMax, limiteVagas, idadeMinima?, idadeMaxima? }`. Usa as mesmas validações de `criarCategoria` e grava
    numa `$transaction`.
- **Front:**
  - Route Handler `/admin/arquivos/exportar-evento/[evento]`, como o de categoria, e o botão em `Exportacoes`.
  - `NovaCategoria` com um textarea `nomes`. A action manda para o lote quando há mais de um nome.
  - "Duplicar" em `CartaoCategoria`. A função pura `nomesDaLista` fica em `src/lib/categorias-lote.ts`.

## Testes
- **Jest:**
  - CSV do evento: colunas, filtro do gestor e 404;
  - lote: cria todas, recusa nome repetido na lista, 409 com o nome que já existe, gestor de outra modalidade.
- **Vitest:**
  - `nomesDaLista`: linhas vazias, espaços, repetidos e limite de 30;
  - a action do lote.
- **Playwright:**
  - cria 3 categorias de uma vez numa modalidade de teste e as remove;
  - "Duplicar" preenche o formulário;
  - o link da planilha do evento baixa um CSV com o cabeçalho certo;
  - axe.
