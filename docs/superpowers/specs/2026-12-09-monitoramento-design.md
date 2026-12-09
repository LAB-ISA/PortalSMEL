# Monitoramento e alertas — design

Item 23 do `docs/plano-melhorias.md`. Hoje um erro 500 só aparece no log e ninguém sabe quando a API ou o banco cai.

## Objetivo
A equipe de TI fica sabendo, por e-mail, quando (1) a API dá erro 500, (2) a API ou o banco saem do ar e voltam e
(3) o backup deixou de servir. Sem serviço externo pago e sem dependência nova.

## Fora do escopo
Sentry/Datadog, painel de métricas, alerta por WhatsApp/SMS, monitor de lentidão.

## Abordagens consideradas
1. **Sentry (SaaS):** completo, mas manda dado de cidadão para fora (LGPD), exige conta e DSN. Descartado.
2. **E-mail pelo `MailService` já existente + cron com script de shell (escolhida):** zero dependência, usa o SMTP
   que já existe, o cron já sabe mandar e-mail (`MAILTO`).
3. Só monitor externo (UptimeRobot): não vê erro 500 isolado. Fica como complemento recomendado no README.

## Desenho
- `HttpExceptionPtFilter` passa a capturar tudo (`@Catch()`): erro que não é `HttpException` vira 500 com
  "Erro interno do servidor." (nada de pilha ou mensagem interna na resposta). 500 ou mais chama um callback.
- `AlertaErroService.registrar`: lê `ALERTA_EMAIL`; chave do erro = método + rota (sem ids: segmentos numéricos ou
  com 20+ caracteres viram `:id`) + status + mensagem com dígitos trocados por `#`; um e-mail por hora por chave
  (avisando quantas vezes repetiu) e teto de 10 por hora. Falha ao alertar só vai para o log, nunca derruba a requisição.
  Nenhum corpo de requisição, cabeçalho ou token entra no e-mail.
- `GET /health` faz `SELECT 1` com limite de 3 s e responde 503 se falhar.
- `deploy/monitoramento/verificar-api.example.sh`: cron de 5 min; avisa uma vez ao cair (2 falhas seguidas, para ignorar
  soluço) e uma ao voltar, com arquivo de estado.
- `deploy/monitoramento/testar-backup.example.sh`: semanal; idade, `gzip -t`, tamanho, `tar -tzf` dos documentos e
  restauração num banco temporário.

## Riscos
O alerta por e-mail depende do SMTP: se ele cair junto, não avisa. Por isso o script de verificação roda no cron (que
usa o e-mail do próprio servidor) e o README sugere rodá-lo de outra máquina.
