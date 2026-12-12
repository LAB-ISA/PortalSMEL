#!/usr/bin/env bash
# Backup do Festival de Verão: banco (mysqldump) + documentos enviados (RGs, comprovantes, termos) + fotos do site.
# Copie para /usr/local/bin/festival-backup.sh, ajuste as variáveis, `chmod 700` e agende no cron (veja infra/README.md).
#
# Senha do banco: NÃO coloque aqui. Use ~/.my.cnf (chmod 600) com [client] user=... password=...
# Os documentos têm dado pessoal (LGPD): guarde o backup com o mesmo cuidado do banco.
# Cópia FORA do servidor: um backup que mora na mesma máquina some junto com ela. Configure OFFSITE_REMOTE (rclone).
# A cópia externa vai SEMPRE cifrada com `age` para a chave pública em AGE_RECIPIENT: o servidor cifra, mas não
# consegue decifrar. A chave privada fica guardada fora do servidor (veja "Backup" em infra/README.md).
set -euo pipefail
umask 077

DB_NAME="${DB_NAME:-festival_verao}"        # TROQUE se o nome for outro
DB_HOST="${DB_HOST:-localhost}"
STORAGE_DIR="${STORAGE_DIR:-/var/www/festival-de-verao/apps/api/storage/documentos}" # = PRIVATE_STORAGE_PATH
PUBLIC_DIR="${PUBLIC_DIR:-/var/www/festival-de-verao/apps/api/storage/publico}"     # = PUBLIC_STORAGE_PATH
BACKUP_DIR="${BACKUP_DIR:-/var/backups/festival-de-verao}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
OFFSITE_REMOTE="${OFFSITE_REMOTE:-}"        # ex.: meubucket:festival-backups  (remoto configurado com `rclone config`)
AGE_RECIPIENT="${AGE_RECIPIENT:-}"          # chave pública age (age1...) ou caminho de um arquivo com chaves públicas

STAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "[$(date -Is)] iniciando backup $STAMP"

mysqldump --host="$DB_HOST" --single-transaction --routines --triggers "$DB_NAME" | gzip > "$BACKUP_DIR/db-$STAMP.sql.gz"

if [ -d "$STORAGE_DIR" ]; then
  tar -czf "$BACKUP_DIR/documentos-$STAMP.tar.gz" -C "$(dirname "$STORAGE_DIR")" "$(basename "$STORAGE_DIR")"
else
  echo "aviso: $STORAGE_DIR não existe; backup de documentos ignorado" >&2
fi

if [ -d "$PUBLIC_DIR" ]; then
  tar -czf "$BACKUP_DIR/fotos-$STAMP.tar.gz" -C "$(dirname "$PUBLIC_DIR")" "$(basename "$PUBLIC_DIR")"
fi

find "$BACKUP_DIR" -type f \( -name 'db-*.sql.gz' -o -name 'documentos-*.tar.gz' -o -name 'fotos-*.tar.gz' \) -mtime +"$RETENTION_DAYS" -delete

if [ -n "$OFFSITE_REMOTE" ]; then
  # Nada sai do servidor sem cifra: o backup tem CPF, documentos e autorizações de menores (LGPD).
  if [ -z "$AGE_RECIPIENT" ]; then
    echo "erro: OFFSITE_REMOTE definido sem AGE_RECIPIENT; a cópia externa NÃO foi enviada (o backup local está feito)" >&2
    exit 1
  fi
  if ! command -v age >/dev/null 2>&1; then
    echo "erro: o programa age não está instalado (apt install age); a cópia externa NÃO foi enviada" >&2
    exit 1
  fi
  if [ -f "$AGE_RECIPIENT" ]; then DESTINO_AGE=(-R "$AGE_RECIPIENT"); else DESTINO_AGE=(-r "$AGE_RECIPIENT"); fi
  CIFRADOS="$(mktemp -d)"
  trap 'rm -rf "$CIFRADOS"' EXIT
  for arquivo in "$BACKUP_DIR"/*-"$STAMP".*; do
    [ -f "$arquivo" ] || continue
    age "${DESTINO_AGE[@]}" -o "$CIFRADOS/$(basename "$arquivo").age" "$arquivo"
  done
  rclone copy "$CIFRADOS" "$OFFSITE_REMOTE"
  echo "cópia externa cifrada enviada para $OFFSITE_REMOTE"
else
  echo "aviso: OFFSITE_REMOTE não definido; backup só existe neste servidor" >&2
fi

echo "[$(date -Is)] backup concluído: db-$STAMP.sql.gz"
