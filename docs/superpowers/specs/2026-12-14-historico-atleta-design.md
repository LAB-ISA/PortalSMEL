# Histórico do atleta: design

Data: 2026-12-14 · Primeiro dos três itens de "Atleta e comunidade" (depois vêm o circuito/ranking anual e a galeria
de fotos por evento).

## Intenção

Quem participa dos eventos da Secretaria quer ver a própria trajetória num lugar só: de que provas participou, em
que ano, se esteve presente, em que lugar ficou e o certificado. Hoje cada inscrição tem o seu detalhe (com o
certificado depois do check-in), mas não há uma visão de conjunto e a colocação não aparece em lugar nenhum da conta.

A ligação entre a colocação e a pessoa, criada aqui, é a base do ranking anual (item 2).

## Objetivos

- Aba **"Meu histórico"** na Minha conta, com as participações da pessoa e dos dependentes dela, agrupadas por ano
  (o ano de início do evento), da mais recente para a mais antiga.
- Cada participação mostra: evento, modalidade e categoria, nome da equipe (se houver), presença do check-in,
  colocação (só quando o resultado da categoria está publicado) e o botão do certificado (quando houve presença).
- Filtro por pessoa quando a conta tem dependentes ("Todos", "Eu", cada dependente).
- No painel, o lançamento da classificação final sugere os nomes dos inscritos confirmados da categoria, para
  ligar a colocação à inscrição.

## Fora do escopo

- Página pública do atleta (decisão: nada público agora; a vitrine pública será o ranking).
- Ranking, pontos e galeria (itens 2 e 3).
- Matrículas em turmas (não têm colocação; ficam como estão em Minha conta › Inscrições).
- Ligar automaticamente resultados já lançados antes desta mudança (ver "Resultados antigos").

## Anti-objetivos

- Mostrar no histórico uma colocação de outra pessoa com o mesmo nome. A ligação nunca é feita só pelo nome solto:
  só vale entre os inscritos confirmados daquela categoria.
- Expor o id da inscrição no resultado público.
- Tornar o lançamento do resultado mais lento ou obrigar a organização a escolher da lista: nome digitado de fora
  continua aceito (só não entra no histórico).

## Como funciona hoje (o que o design toca)

- Resultado por categoria (`Resultado` no banco): `classificacao` é JSON `{ posicao, nome }[]`, digitado no painel
  (`EditorResultados`) e validado por `validarResultado` (shared-types, a mesma no front e no back). O datalist do
  editor sugere só as equipes dos grupos.
- Categoria com chaveamento: a classificação vem de `resultadoDaChave` (shared-types), com os nomes dos
  `ParticipanteChave`, que já apontam para a inscrição (`inscricaoId`); o `ChaveamentosService` grava no `Resultado`.
- Inscrição: `nomeEquipe` (dupla/equipe) e `IntegranteInscricao` (com `userId` ou `dependenteId`), `presencaDia`
  por inscrição. Certificado em `/minha-conta/inscricoes/[id]/certificado` (só confirmada e com presença).

## Abordagens consideradas

1. **Ligar no momento de salvar o resultado (escolhida).** Cada item da classificação ganha `inscricaoId` opcional.
   O servidor, ao salvar, procura entre as inscrições **confirmadas** da categoria a que tem o mesmo nome de
   exibição (sem diferenciar maiúsculas e espaços nas pontas) e grava o id. O histórico lê direto. Nada muda para
   quem lança: o painel só passa a sugerir os nomes certos. Prós: simples, sem tabela nova, ligação estável mesmo se
   o nome da equipe mudar depois. Contra: resultados antigos só se ligam quando forem salvos de novo.
2. **Casar pelo nome na hora de ler o histórico.** Sem mudar o resultado; o histórico compara nomes a cada leitura.
   Frágil (nome da equipe mudou, nome digitado com acento diferente) e repete o trabalho em cada tela. Descartada.
3. **Tabela própria de colocações (`colocacoes`).** Mais estrutura para consultas, mas duplica o que já está no JSON
   e exige manter os dois em sincronia. Para o volume da Secretaria (dezenas de categorias por evento) não compensa.
   Pode ser revista no ranking se a consulta pedir.

## Design

### Nome de exibição da inscrição

Função pura (shared-types, usada no back e no front): `nomeNaClassificacao(inscricao)` = `nomeEquipe` quando houver;
senão o nome dos integrantes em ordem, separados por " / " (individual: o nome do atleta; dupla sem nome: "Ana Souza /
Bia Lima"). É o texto que o painel sugere e o que o servidor compara.

### Ligação ao salvar

- Tipo: `classificacao: { posicao: number; nome: string; inscricaoId?: string }[]`. O cliente não manda
  `inscricaoId` (o DTO ignora o campo); só o servidor preenche.
- `ResultadosService.salvar` (resultado manual) e o `ChaveamentosService` (resultado do chaveamento) chamam a mesma
  função de ligação antes de gravar: carrega as inscrições `CONFIRMADA` da categoria com os integrantes, monta o
  mapa `chave(nome) → inscricaoId` e preenche cada item. No chaveamento, quando o participante já tem `inscricaoId`,
  usa esse direto.
- Dois inscritos com o mesmo nome de exibição na categoria: nenhum dos dois é ligado por nome (não dá para saber
  qual); no chaveamento continua valendo o `inscricaoId` do participante.
- Leitura pública (`GET /resultados`): remove o `inscricaoId` de cada item.

### Painel (lançamento do resultado)

- `GET /admin/resultados?evento=` passa a trazer, por categoria, `inscritos: string[]` (os nomes de exibição das
  inscrições confirmadas) e, em cada item da classificação, se está ligado (`ligado: boolean`, sem o id).
- O datalist da classificação final sugere esses nomes (além das equipes dos grupos, como hoje).
- Cada linha da classificação mostra um sinal discreto: "inscrito" (ligado) ou "fora da lista" (não entra no
  histórico). Não bloqueia salvar nem publicar.

### API do histórico

`GET /users/me/historico` (cidadão logado). Devolve as participações em que um integrante é a própria pessoa
(`userId`) ou um dependente dela (`dependenteId` de um dependente do usuário), só de inscrições `CONFIRMADA`.
Ownership no serviço: o filtro sai sempre do usuário do token.

Cada item: `inscricaoId` (para os links da própria conta), `pessoa` (`{ tipo: 'eu' | 'dependente', id, nome }`),
`evento` (`slug`, `nome`, `ano`), `modalidade`, `categoria`, `nomeEquipe`, `presenca` (`PENDENTE | PRESENTE | FALTOU`),
`colocacao` (`number | null`, só de resultado publicado e ligado a esta inscrição), `certificado` (`boolean`: presença
`PRESENTE`), `dataProva` (data de início do evento, para ordenar). Ordem: mais recente primeiro.

Quem fez a inscrição de outra pessoa sem ser dependente (ex.: só cuidou da inscrição de alguém) não vê essa
participação no próprio histórico: o histórico é de quem competiu.

### Tela "Meu histórico"

- Nova aba em Minha conta (`minha-conta/(abas)/historico`), entre "Inscrições" e "Documentos".
- Topo: três números (participações, presenças, pódios) para a pessoa filtrada.
- Filtro por pessoa só quando há dependentes com participação.
- Lista por ano. Cartão de cada participação:

  ```
  2027 ─────────────────────────────────────────
  ┌──────────────────────────────────────────────┐
  │ Festival de Verão 2027                       │
  │ Surf · Open Masculino            🥈 2º lugar │
  │ Theo Costa · Presente                        │
  │ [Ver a inscrição]  [Certificado]             │
  └──────────────────────────────────────────────┘
  ```

  Pódio (1º, 2º, 3º) em destaque com as cores de ouro, prata e bronze; outras colocações como "5º lugar"; sem
  resultado publicado, nada (nem "sem colocação"). Faltou: "Não compareceu", sem certificado.
- Vazio: "Suas participações aparecem aqui depois da inscrição confirmada", com o botão "Ver eventos".
- Visual da área da conta (identidade da Prefeitura), mesmos componentes das outras abas.

### Resultados antigos

Os resultados salvos antes desta mudança não têm `inscricaoId`. Eles se ligam quando forem salvos de novo no
painel. Decisão de quem constrói: oferecer um script de uma vez (`prisma/ligar-resultados.ts`, com prévia) que roda
a mesma função de ligação em todos os resultados, para o servidor.

## Testes

- shared-types: `nomeNaClassificacao` (equipe, individual, dupla sem nome).
- Back: ligação ao salvar (manual e chaveamento; homônimos não ligam; nome de fora fica sem id; só confirmadas);
  `GET /resultados` sem `inscricaoId`; `GET /users/me/historico` (só confirmadas, eu e dependentes, colocação só de
  resultado publicado, não vê inscrição de outra conta).
- Front: função pura que agrupa por ano e calcula os números do topo (`src/lib/historico.ts`); e2e da aba com a
  Marina do seed de exemplo.

## Decididas por quem constrói

- Ano = ano da `dataInicio` do evento.
- Sinal "inscrito / fora da lista" no editor como texto pequeno ao lado do nome.
- Script para ligar resultados antigos.
- Seed de exemplo: um resultado publicado ligado à Marina, para a tela e o e2e terem o que mostrar.

## Mudanças na implementação

- Dupla sem nome de equipe aparece como "Ana Souza e Bia Lima" (com " e ", igual à chave que o site já mostra), e
  não com " / ".
- Sem participação semeada no exemplo: o futsal adulto exige 8 atletas e documentos aprovados, e uma inscrição
  confirmada sem isso volta para "Aguardando a equipe" no recálculo. O teste de tela faz o caminho real (inscrição
  confirmada, presença, resultado salvo pelo painel e o histórico).
- O filtro por pessoa são links (`?pessoa=`), sem script.
