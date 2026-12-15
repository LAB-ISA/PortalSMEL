# ADR-0004: Transações do Prisma em READ COMMITTED

- Status: Aceito
- Data: 2026-12-15

## Contexto

O controle de vagas confia numa trava: a transação faz `SELECT ... FOR UPDATE` na categoria e só depois conta as
inscrições que ocupam vaga, para decidir entre vaga e lista de espera. O mesmo vale para cancelar, promover a fila,
mudar o limite de vagas no painel, entrar pelo convite e analisar documentos.

O teste de carga da abertura (`scripts/carga/abertura.mjs`, 300 pessoas pedindo 20 vagas no mesmo segundo) encheu
**38 de 20 vagas**. O MySQL usa REPEATABLE READ por padrão: a transação lê sempre a "foto" tirada na primeira leitura
comum, e essa leitura (achar a categoria) vem antes da trava. Quem esperava a trava contava as inscrições como estavam
antes de os outros gravarem, e todos achavam vaga.

## Decisão

O `PrismaService` passa `transactionOptions.isolationLevel = ReadCommitted` (`OPCOES_PRISMA`): toda transação
interativa da API roda em READ COMMITTED, em que cada leitura vê o que já foi gravado. Com a trava, a contagem fica
certa. O placar ao vivo (`chaveamentos.service`) já usava esse nível explicitamente.

## Por quê

- Corrige de uma vez todas as transações que seguem o padrão "lê, trava, conta", em vez de mexer em cada uma (e
  esquecer a próxima que alguém escrever).
- READ COMMITTED com `FOR UPDATE` é o padrão usual para esse tipo de controle (é o nível padrão do PostgreSQL); no
  MySQL 8 o binlog em formato ROW, o padrão, funciona com ele.
- Medido: depois da mudança, 300 pessoas para 20 vagas deram 20 com vaga e 280 na fila; 500 para 50 deram 50 e 450,
  sem erro e com todas as respostas em cerca de 2 s.

## Alternativas

- Pôr a trava como primeira instrução de cada transação: resolve, mas depende de lembrar disso em todo lugar, e várias
  funções leem antes de saber qual categoria travar.
- `SERIALIZABLE`: mais travas e deadlocks na abertura, sem ganho sobre a trava explícita.
- Contagem com `FOR UPDATE` / `LOCK IN SHARE MODE`: muda cada consulta, mesmo problema de lembrar.

## Consequências

- Duas leituras da mesma linha dentro de uma transação podem ver valores diferentes se outra transação gravar no meio.
  Onde isso importa, a regra continua sendo travar antes (`travarCategoria`, `travarInscricao`).
- Antes de cada abertura grande, rodar `pnpm carga:abertura` (ver `docs/operacao.md`).
