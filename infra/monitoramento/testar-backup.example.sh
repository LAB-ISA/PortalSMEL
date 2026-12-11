#!/usr/bin/env bash
# Confere se o backup serve: o dump mais novo existe, é recente, descomprime, tem tamanho de banco de verdade e
# RESTAURA num banco temporário (que é apagado em seguida). Também testa o arquivo de documentos.
# Copie para /usr/local/bin/festival-testar-backup.sh, `chmod 700` e agende uma vez por semana:
#   MAILTO=ti@saquarema.rj.gov.br
#   30 4 * * 1 /usr/local/bin/festival-testar-backup.sh
# Sai com código 1 e escreve o motivo em stderr se algo falhar (o cron avisa por e-mail). Sucesso imprime uma linha.
# Senha do banco: ~/.my.cnf (chmod 600), como no backup. RESTAURAR=nao pula só o teste de restauração.
set -uo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/festival-de-verao}"
IDADE_MAX_HORAS="${IDADE_MAX_HORAS:-36}"
MIN_BYTES="${MIN_BYTES:-10000}"        # tamanho do dump já descomprimido
RESTAURAR="${RESTAURAR:-sim}"
DB_HOST="${DB_HOST:-localhost}"

falha() { echo "FALHA: $*" >&2; exit 1; }

dump="$(ls -1t "$BACKUP_DIR"/db-*.sql.gz 2>/dev/null | head -n1 || true)"
[ -n "$dump" ] || falha "nenhum dump db-*.sql.gz em $BACKUP_DIR."
nome="$(basename "$dump")"

[ -z "$(find "$dump" -mmin +$((IDADE_MAX_HORAS * 60)))" ] || falha "o dump mais novo ($nome) tem mais de $IDADE_MAX_HORAS horas: o backup parou de rodar?"
gzip -t "$dump" 2>/dev/null || falha "o dump $nome está corrompido (gzip -t não passa)."
tamanho="$(gzip -dc "$dump" | wc -c | tr -d ' ')"
[ "$tamanho" -ge "$MIN_BYTES" ] || falha "o dump $nome está pequeno demais ($tamanho bytes descomprimido; mínimo $MIN_BYTES)."

docs="$(ls -1t "$BACKUP_DIR"/documentos-*.tar.gz 2>/dev/null | head -n1 || true)"
if [ -n "$docs" ]; then
  tar -tzf "$docs" >/dev/null 2>&1 || falha "o arquivo de documentos $(basename "$docs") está corrompido (tar -tzf não passa)."
fi

if [ "$RESTAURAR" = "sim" ]; then
  temp="festival_restore_teste_$$"
  trap 'mysql --host="$DB_HOST" -e "DROP DATABASE IF EXISTS \`$temp\`" >/dev/null 2>&1' EXIT
  mysql --host="$DB_HOST" -e "CREATE DATABASE \`$temp\`" || falha "não consegui criar o banco temporário $temp (usuário sem permissão?)."
  gzip -dc "$dump" | mysql --host="$DB_HOST" "$temp" || falha "o dump $nome não restaurou."
  tabelas="$(mysql --host="$DB_HOST" -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$temp'")"
  [ "${tabelas:-0}" -ge 1 ] || falha "o dump $nome restaurou, mas sem nenhuma tabela."
  usuarios="$(mysql --host="$DB_HOST" -N -e "SELECT COUNT(*) FROM \`$temp\`.users" 2>/dev/null || true)"
  echo "OK: $nome restaurado em banco temporário ($tabelas tabelas${usuarios:+, $usuarios usuários})${docs:+; documentos: $(basename "$docs") legível}."
else
  echo "OK: $nome inteiro e recente (restauração pulada)${docs:+; documentos: $(basename "$docs") legível}."
fi
