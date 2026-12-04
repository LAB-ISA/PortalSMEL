# Resultados com tabela completa

Data: 2026-12-04. Branch: `feat/resultados-visual`.

## Por quê

A página de resultados de um evento mostra só a classificação final (pódio). Quem acompanha um campeonato quer ver
a tabela inteira, como nas páginas de campeonato dos portais de esporte: pontos, jogos, vitórias, saldo, os últimos
jogos de cada equipe, os jogos por rodada e o mata-mata.

## Escopo

Na página `/resultados/[evento]`, em cada categoria, abaixo do pódio:

1. **Classificação por grupo**: posição, equipe, P, J, V, E, D, GP, GC, SG, % e os últimos jogos (V/E/D). As equipes
   que se classificam para o mata-mata ficam marcadas em verde, com legenda. No celular a tabela rola na horizontal
   com a coluna da equipe fixa.
2. **Jogos por rodada**: ao lado da tabela no computador (abaixo no celular), com setas para trocar de rodada.
   Cada jogo mostra data, horário, local e placar.
3. **Mata-mata**: as fases (semifinal, disputa de 3º e final) com o placar; quem venceu fica em destaque, e os
   pênaltis aparecem quando houver.

Modalidades sem jogos (surf, corrida) continuam só com o pódio: os campos novos são opcionais.

## Decisões

- A tabela é **calculada a partir dos jogos** (função pura testada em `src/lib/tabela.ts`), não digitada: vitória vale
  3 pontos, empate 1. Desempate: pontos, vitórias, saldo, gols pró e nome. Jogo sem placar não conta.
  Quando houver API, o back pode mandar os jogos e o front continua calculando (ou o back manda a tabela pronta).
- Contrato (`tipos.ts`): `Resultado` ganha `grupos?` (nome, equipes, quantas se classificam, jogos) e `mataMata?`
  (fases com jogos). `Jogo` tem rodada, data, horário, local, mandante, visitante, placar e pênaltis opcionais.
- Dados fictícios da Copa de Futsal 2026 coerentes com o pódio e com a notícia da final já publicados.

## Fora do escopo

- Artilharia, cartões e súmulas.
- Gravar os resultados no servidor (depende da API; o painel já edita e confere, ver abaixo).

## Atualização: sem pódio e com gestão pelo painel

- A página pública deixa de mostrar o pódio e a lista do 4º lugar em diante. Categorias com jogos mostram
  classificação, jogos e mata-mata; categorias sem jogos mostram uma tabela simples com a classificação final.
- **Painel** (`/admin/resultados` e `/admin/resultados/[evento]`): a organização escolhe o evento e a categoria e
  edita a classificação final, os grupos (nome, equipes, quantas se classificam), os jogos de cada grupo (rodada,
  data, horário, local, mandante, visitante, placar e pênaltis) e as fases do mata-mata. Categoria sem resultado pode
  ganhar um. A tabela calculada aparece em prévia enquanto edita.
- Validação por função pura testada (`src/lib/resultados.ts`, `validarResultado`), com mensagens em português:
  nomes obrigatórios e sem repetição, grupo com ao menos 2 equipes, classificados entre 1 e o total, jogo com equipes
  diferentes e do próprio grupo, rodada inteira a partir de 1, data válida, placar com os dois lados (inteiros de 0 a
  99) ou nenhum, pênaltis só em empate e sem empate nos pênaltis.
- Sem API ainda: salvar confere tudo e marca como pronto para publicar (protótipo, como as fotos). O ponto de envio
  fica marcado no código. A checagem definitiva precisa ser repetida no back quando a API existir.
