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
- Cadastro de jogos pelo painel (depende da API).
