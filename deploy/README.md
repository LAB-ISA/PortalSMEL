# Exemplos de deploy

Arquivos de **exemplo** para colocar o Festival de Verão no ar num servidor Linux com nginx e PM2. Nenhum contém
segredo: copie, troque os valores marcados com `TROQUE` e valide antes de usar.

| Arquivo | Para quê |
|---|---|
| [`nginx.festival.example.conf`](nginx.festival.example.conf) | Proxy HTTPS do site e da API (`/api`) |
| [`ecosystem.config.example.cjs`](ecosystem.config.example.cjs) | Processos do PM2 (backend e frontend) |
| [`backup.example.sh`](backup.example.sh) | Backup do banco MySQL, dos documentos enviados e das fotos do site, com cópia externa |

## Primeira instalação

```bash
git clone https://github.com/LAB-ISA/FestivalDeVerao.git /var/www/festival-de-verao
cd /var/www/festival-de-verao
cp .env.example apps/backend/.env          # preencha com os valores de produção
pnpm install --frozen-lockfile
pnpm build
pnpm --filter festival-verao-back db:deploy
pnpm db:seed                               # tipos de documento, admin inicial e os eventos do código
```

Em produção: `NODE_ENV=production`, segredos JWT novos (`openssl rand -hex 32`), `FRONTEND_URL` com o domínio real e
`PRIVATE_STORAGE_PATH` numa pasta fora da web pública. No `apps/frontend/.env`, `API_URL=http://127.0.0.1:3333/api`
(direto na API, sem passar pelo nginx): o Next repassa à API o IP de quem abriu o site, e o limite de tentativas da API
conta por pessoa. Passando pelo nginx, ele troca esse IP pelo do próprio servidor e o limite vira um só para todos. `PUBLIC_STORAGE_PATH` guarda as fotos de capa enviadas pelo
painel (o nginx serve direto de lá, veja abaixo).

## Atualizar o servidor (a cada versão nova)

```bash
cd /var/www/festival-de-verao
git pull
pnpm install --frozen-lockfile
pnpm build
pnpm --filter festival-verao-back db:deploy   # aplica as migrations novas
pnpm db:seed                                   # só se a versão trouxer evento ou projeto novo (veja docs/operacao.md)
pm2 restart ecosystem.config.cjs --update-env
```

O `db:seed` pode rodar de novo sem medo: ele cria o que falta e só atualiza a aparência e as flags que são do código.
Textos, datas, modalidades, categorias e vagas editados pelo painel ficam como estão.

Depois confira `pm2 logs` por alguns segundos e abra o site.

## nginx

1. Copie para `/etc/nginx/sites-available/festival-de-verao`, ative com um link em `sites-enabled` e troque o domínio.
2. Troque também o `alias` do bloco `/arquivos/publicos/` pelo `PUBLIC_STORAGE_PATH` (caminho absoluto).
3. `sudo nginx -t && sudo systemctl reload nginx`.
4. Feche as portas 3000 e 3333 no firewall: só o nginx deve alcançá-las (`ufw allow 80,443/tcp`).

## PM2

```bash
cp deploy/ecosystem.config.example.cjs ecosystem.config.cjs   # ajuste APP_DIR
pm2 start ecosystem.config.cjs
pm2 save && pm2 startup            # sobe sozinho quando o servidor reiniciar
pm2 install pm2-logrotate          # impede o log de encher o disco
```

## Backup

```bash
sudo cp deploy/backup.example.sh /usr/local/bin/festival-backup.sh && sudo chmod 700 /usr/local/bin/festival-backup.sh
# crontab -e  →  todo dia às 3h:
0 3 * * * /usr/local/bin/festival-backup.sh >> /var/log/festival-backup.log 2>&1
```

Teste a restauração de vez em quando: backup que nunca foi restaurado não é backup.
