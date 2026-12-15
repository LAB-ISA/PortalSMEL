# ADR-0003: Bloqueio de login por conta e IP, em memória
- Status: Aceito
- Data: 2026-12-15

## Contexto
O login bloqueava a conta por 15 minutos depois de 5 senhas erradas, contadas só pela conta. Quem soubesse o e-mail do
admin geral ou de um gestor podia errar de propósito e deixar a pessoa sem painel em dia de evento.

## Decisão
Duas camadas (`apps/api/src/common/utils/bloqueio-login.util.ts`):
- conta + IP, em memória: 5 senhas erradas daquele IP naquela conta bloqueiam só esse par por 15 minutos;
- conta, no banco (campos que já existiam): 50 senhas erradas seguidas, de qualquer lugar, bloqueiam a conta por
  15 minutos e geram aviso no log. Segura o ataque espalhado por muitos IPs.

## Por quê
Quem erra de propósito tranca a si mesmo, não a dona da conta. A API roda numa instância só (PM2, decisão já registrada
no `infra/README.md` por causa do limite de tentativas), então a memória basta e não precisa de tabela nova. O IP vem do
`req.ip`, que confia só no nginx local (`trust proxy 1`).

## Alternativas
- Tabela de tentativas por conta e IP no banco: sobrevive a reinício, mas grava no banco a cada senha errada e cresce sem
  limite sob ataque.
- CAPTCHA depois de alguns erros: depende de serviço externo e atrapalha a acessibilidade.

## Consequências
- Reiniciar a API zera a contagem por IP (a do banco continua).
- Se um dia a API rodar em mais de uma instância, esta contagem precisa ir para um lugar compartilhado (Redis ou banco).
