# ADR-0002: "Sair" encerra a sessão com uma lista de tokens revogados
- Status: Aceito
- Data: 2026-12-15

## Contexto
As sessões são JWT sem estado (7 dias para o cidadão, 8 horas para o painel). O "Sair" só apagava o cookie: se alguém
tivesse copiado o token (computador público, extensão maliciosa), ele continuava valendo até vencer. Já existia o
"Sair de todos os aparelhos" (`sessoesEncerradasEm`), que derruba todas as sessões da pessoa.

## Decisão
Todo token novo leva um identificador (`jti`, UUID). O "Sair" chama `POST /users/me/sair` ou `POST /admin/auth/sair`,
que grava o `jti` na tabela `tokens_revogados` até a hora em que o token venceria. As estratégias JWT recusam token cujo
`jti` está na tabela. A cada revogação, as linhas vencidas são apagadas.

## Por quê
É a forma de encerrar uma sessão só, sem derrubar os outros aparelhos da pessoa. A consulta é pela chave primária e
acontece junto com a busca da conta que as estratégias já fazem a cada pedido.

## Alternativas
- Encurtar o token do cidadão para 1 dia: diminui a janela, mas não fecha, e obriga a entrar todo dia.
- Usar o "Sair de todos" no "Sair": derrubaria o celular da pessoa quando ela sai do computador.
- Sessão no servidor (Redis): mudaria toda a autenticação e traria um serviço novo para manter.

## Consequências
- Migration `20261231130000_tokens_revogados`.
- Tokens emitidos antes desta versão não têm `jti` e vencem sozinhos (no máximo 7 dias).
- O site sai mesmo se a API estiver fora do ar (a chamada é tentada e o cookie é apagado de qualquer jeito).
