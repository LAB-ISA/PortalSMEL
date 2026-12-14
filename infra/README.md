# Exemplos de deploy

Arquivos de **exemplo** para colocar o Festival de Verão no ar num servidor Linux com nginx e PM2. Nenhum contém
segredo: copie, troque os valores marcados com `TROQUE` e valide antes de usar.

| Arquivo | Para quê |
|---|---|
| [`nginx.festival.example.conf`](nginx.festival.example.conf) | Proxy HTTPS do site e da API (`/api`) |
| [`ecosystem.config.example.cjs`](ecosystem.config.example.cjs) | Processos do PM2 (backend e frontend) |
| [`backup.example.sh`](backup.example.sh) | Backup do banco MySQL, dos documentos enviados e das fotos do site, com cópia externa |
| [`monitoramento/verificar-api.example.sh`](monitoramento/verificar-api.example.sh) | Cron de 5 em 5 minutos: avisa quando a API (ou o banco) cai e quando volta |
| [`monitoramento/testar-backup.example.sh`](monitoramento/testar-backup.example.sh) | Cron semanal: confere o backup mais novo e restaura num banco temporário |

## Primeira instalação

```bash
git clone https://github.com/LAB-ISA/PortalSMEL.git /var/www/festival-de-verao
cd /var/www/festival-de-verao
cp .env.example apps/api/.env          # preencha com os valores de produção
pnpm install --frozen-lockfile
pnpm build
pnpm --filter festival-verao-back db:deploy
pnpm db:seed                               # tipos de documento, admin inicial e os eventos do código
```

Nunca rode `db:seed:exemplo` no servidor: ele cria contas, eventos, projetos e notícias fictícios. Se rodou por engano,
veja "Dados de exemplo" em `docs/operacao.md` (`pnpm db:limpar-exemplo`).

Em produção: `NODE_ENV=production`, segredos JWT novos (`openssl rand -hex 32`), `FRONTEND_URL` com o domínio real e
`PRIVATE_STORAGE_PATH` numa pasta fora da web pública. No `apps/web/.env`, `API_URL=http://127.0.0.1:3333/api`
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

O `db:seed` pode rodar de novo sem medo: ele cria o que falta e só atualiza a aparência do evento e as flags que são do
código. Textos, datas, modalidades (inclusive a cor e o ícone delas), categorias e vagas editados pelo painel ficam
como estão.

Depois confira `pm2 logs` por alguns segundos e abra o site.

## nginx

1. Copie para `/etc/nginx/sites-available/festival-de-verao`, ative com um link em `sites-enabled` e troque o domínio.
2. Troque também o `alias` do bloco `/arquivos/publicos/` pelo `PUBLIC_STORAGE_PATH` (caminho absoluto).
3. `sudo nginx -t && sudo systemctl reload nginx`.
4. Feche as portas 3000 e 3333 no firewall: só o nginx deve alcançá-las (`ufw allow 80,443/tcp`). A API e o Next já
   escutam só em `127.0.0.1` (a API pelo `HOST`, o Next pelo `-H 127.0.0.1` do PM2); o firewall é a segunda trava.
5. Defina `SITE_URL` no `apps/web/.env` com o endereço público (`https://...`). Em produção ele é obrigatório: sem ele
   o QR do comprovante e a prévia ao compartilhar dão erro, em vez de usar um endereço que o navegador pode forjar.

## PM2

```bash
cp infra/ecosystem.config.example.cjs ecosystem.config.cjs   # ajuste APP_DIR
pm2 start ecosystem.config.cjs
pm2 save && pm2 startup            # sobe sozinho quando o servidor reiniciar
pm2 install pm2-logrotate          # impede o log de encher o disco
```

Mantenha **uma instância** de cada app (`instances: 1`, como no exemplo). O limite de tentativas de login e de
cadastro fica na memória da API: com duas ou mais instâncias, cada uma contaria separado e o limite valeria em dobro.
Para escalar, antes é preciso guardar esse limite num Redis (`@nestjs/throttler` com armazenamento Redis).

## Antivírus (ClamAV)

Os documentos enviados (RG, comprovante, termo) passam pelo ClamAV antes de serem gravados: a equipe abre esses
arquivos no painel. Com o antivírus ligado, arquivo com vírus é recusado, e se o antivírus não responder o envio
também é recusado (a pessoa vê "tente de novo em alguns minutos").

```bash
sudo apt install clamav-daemon
sudo systemctl stop clamav-freshclam && sudo freshclam && sudo systemctl start clamav-freshclam   # baixa as assinaturas
```

Em `/etc/clamav/clamd.conf`, deixe o clamd ouvindo só na própria máquina e aceitando arquivos de até 12 MB:

```
TCPSocket 3310
TCPAddr 127.0.0.1
StreamMaxLength 12M
```

`sudo systemctl restart clamav-daemon` e, no `apps/api/.env`, `CLAMAV_HOST=127.0.0.1` (e `CLAMAV_PORT=3310`). Para
testar, envie como documento o arquivo de teste EICAR (`https://www.eicar.org`): ele deve ser recusado. O clamd usa
cerca de 1 GB de memória.

## E-mail (SMTP institucional)

O site manda e-mail de confirmação de conta, de redefinição de senha, dos avisos das inscrições, dos avisos em massa e
do lembrete da véspera da prova. Sem um remetente bem configurado, esses e-mails caem no spam.

1. Peça à TI da Prefeitura uma conta SMTP para um remetente do domínio oficial, por exemplo
   `esporte@saquarema.rj.gov.br`. Preencha `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` e
   `SMTP_FROM` no `apps/api/.env`. Deixe `MAIL_CAPTURA_ARQUIVO` vazio em produção.
2. No DNS do domínio, confira com a TI:
   - **SPF**: o registro TXT do domínio autoriza o servidor de envio (ex.: `v=spf1 include:<provedor> ~all`).
   - **DKIM**: o provedor gera a chave; publique o TXT `<seletor>._domainkey` que ele indicar.
   - **DMARC**: TXT `_dmarc` com pelo menos `v=DMARC1; p=none; rua=mailto:<caixa da TI>` (depois de umas semanas sem
     problema, `p=quarantine`).
3. Teste mandando um e-mail para uma conta Gmail e veja em "Mostrar original" se SPF, DKIM e DMARC aparecem como
   `PASS`.

Se o SMTP falhar, o aviso não se perde: vai para a tabela `emails_pendentes` e é tentado de novo em 5 min, 15 min,
1 h, 3 h e 12 h. Depois disso fica marcado em `falhou_em`, com o erro em `ultimo_erro`. Para ver o que está travado:
`SELECT para, assunto, tentativas, ultimo_erro FROM emails_pendentes WHERE enviado_em IS NULL;`. Confirmação de conta
e redefinição de senha não entram na fila: a pessoa vê o erro e pede de novo.

## Backup

```bash
sudo cp infra/backup.example.sh /usr/local/bin/festival-backup.sh && sudo chmod 700 /usr/local/bin/festival-backup.sh
# crontab -e  →  todo dia às 3h:
0 3 * * * /usr/local/bin/festival-backup.sh >> /var/log/festival-backup.log 2>&1
```

Teste a restauração de vez em quando: backup que nunca foi restaurado não é backup.

### Cópia externa cifrada

A cópia que sai do servidor (`OFFSITE_REMOTE`) vai sempre cifrada com [age](https://age-encryption.org). O servidor
só tem a chave **pública**: consegue cifrar, mas não decifrar. Quem invadir o servidor não lê as cópias externas.

1. Num computador da Secretaria (não no servidor), gere o par de chaves: `age-keygen -o festival-backup-chave.txt`.
   O comando mostra a chave pública (`age1...`).
2. Guarde `festival-backup-chave.txt` (a chave **privada**) em dois lugares seguros fora do servidor, por exemplo um
   cofre de senhas e um pendrive guardado. **Sem ela, as cópias externas não podem ser restauradas.**
3. No servidor: `sudo apt install age rclone` e, no cron, defina as duas variáveis:
   `0 3 * * * OFFSITE_REMOTE=meubucket:festival-backups AGE_RECIPIENT=age1... /usr/local/bin/festival-backup.sh ...`

Sem `AGE_RECIPIENT` o script faz o backup local, não manda nada para fora e sai com erro (o cron avisa).

Para restaurar uma cópia externa: baixe os arquivos `.age` e decifre com a chave privada, por exemplo
`age -d -i festival-backup-chave.txt -o db-AAAAMMDD-HHMMSS.sql.gz db-AAAAMMDD-HHMMSS.sql.gz.age`.

## Monitoramento

Dois avisos, os dois por e-mail e sem serviço externo:

1. **Erros da API.** Defina `ALERTA_EMAIL` no `apps/api/.env` (vários endereços separados por vírgula). Todo erro 500
   manda um e-mail com a rota, a hora e o início da pilha, no máximo um por hora para o mesmo erro e dez por hora no
   total. Usa o SMTP já configurado.
2. **API ou banco fora do ar.** `GET /api/health` devolve 503 quando o MySQL não responde em 3 s. O script de verificação
   chama essa rota e avisa uma vez ao cair e uma ao voltar (o e-mail sai pelo cron, via `MAILTO`):

```bash
sudo cp infra/monitoramento/verificar-api.example.sh /usr/local/bin/festival-verificar-api.sh && sudo chmod 700 /usr/local/bin/festival-verificar-api.sh
# crontab -e  →  MAILTO=ti@saquarema.rj.gov.br  e  a cada 5 minutos:
*/5 * * * * /usr/local/bin/festival-verificar-api.sh
```

Para o aviso chegar mesmo se o servidor inteiro cair, rode esse script de **outra máquina** (apontando `API_URL` para o
endereço público) ou use um monitor externo gratuito (UptimeRobot) na mesma rota.

### Testar o backup

```bash
sudo cp infra/monitoramento/testar-backup.example.sh /usr/local/bin/festival-testar-backup.sh && sudo chmod 700 /usr/local/bin/festival-testar-backup.sh
# crontab -e  →  toda segunda às 4h30 (o usuário precisa poder criar e apagar bancos; senha em ~/.my.cnf):
30 4 * * 1 /usr/local/bin/festival-testar-backup.sh
```

Falha (e avisa) se o dump mais novo tiver mais de 36 h, estiver corrompido ou pequeno demais, se o arquivo de documentos
não abrir ou se o dump não restaurar. `RESTAURAR=nao` pula só a restauração.
