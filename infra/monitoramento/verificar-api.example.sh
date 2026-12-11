#!/usr/bin/env bash
# Vigia a API do portal: chama /api/health (que também testa o banco) e avisa quando ela cai e quando volta.
# Copie para /usr/local/bin/festival-verificar-api.sh, `chmod 700` e agende no cron a cada 5 minutos:
#   MAILTO=ti@saquarema.rj.gov.br
#   */5 * * * * /usr/local/bin/festival-verificar-api.sh
# O cron manda por e-mail tudo o que o script imprimir. Saiu em silêncio = está tudo bem (ou já avisamos).
# Avisa UMA vez ao cair (depois de FALHAS_PARA_ALERTAR falhas seguidas, para ignorar soluços) e UMA vez ao voltar.
set -u

API_URL="${API_URL:-http://127.0.0.1:3333/api/health}"
ESTADO_ARQUIVO="${ESTADO_ARQUIVO:-/var/tmp/festival-api-estado}"
FALHAS_PARA_ALERTAR="${FALHAS_PARA_ALERTAR:-2}"
TEMPO_LIMITE="${TEMPO_LIMITE:-10}"

estado="ok"
[ -f "$ESTADO_ARQUIVO" ] && estado="$(head -n1 "$ESTADO_ARQUIVO")"

codigo="$(curl -s -o /dev/null -w '%{http_code}' --max-time "$TEMPO_LIMITE" "$API_URL" 2>/dev/null || true)"
[ -n "$codigo" ] || codigo="000"
agora="$(date '+%d/%m/%Y %H:%M')"

if [ "$codigo" = "200" ]; then
  if [ "$estado" = "fora" ]; then
    echo "API RECUPERADA em $agora: $API_URL voltou a responder."
  fi
  echo "ok" > "$ESTADO_ARQUIVO"
  exit 0
fi

# Falhou (503 = banco fora; 000 = nem conectou; outros = erro da API ou do nginx).
[ "$estado" = "fora" ] && exit 0 # já avisamos; não repete a cada 5 minutos

falhas=0
case "$estado" in falhas:*) falhas="${estado#falhas:}" ;; esac
falhas=$((falhas + 1))

if [ "$falhas" -ge "$FALHAS_PARA_ALERTAR" ]; then
  echo "fora" > "$ESTADO_ARQUIVO"
  echo "ALERTA: a API não respondeu em $agora (HTTP $codigo, $falhas verificações seguidas)."
  echo "Endereço: $API_URL"
  echo "Veja: pm2 logs  |  systemctl status mysql  |  docs/operacao.md (Monitoramento)."
  exit 1
fi

echo "falhas:$falhas" > "$ESTADO_ARQUIVO"
exit 0
