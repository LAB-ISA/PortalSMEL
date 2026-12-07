# Operação

## Contas de exemplo (desenvolvimento)

Depois de `pnpm db:migrate` e `pnpm db:seed`, rode o seed de exemplo (não roda com `NODE_ENV=production`):

```bash
pnpm --filter festival-verao-back db:seed:exemplo
```

Ele cria (ou atualiza) a cidadã **Marina Costa**, `marina.costa@email.com`, senha `festival2027`, já com o e-mail
confirmado, e o dependente **Theo Costa**. O acesso do painel é o admin inicial do `db:seed`
(`ADMIN_INITIAL_EMAIL` / `ADMIN_INITIAL_PASSWORD` do `apps/backend/.env`).

## Confirmar e-mail sem SMTP

Sem `SMTP_HOST`, a API não envia e-mail: o cadastro funciona, mas o link de confirmação não chega, e o login responde
"Confirme seu e-mail para entrar". O banco guarda só o hash (SHA-256) do token, então não dá para montar o link a
partir dele. Em desenvolvimento, há dois caminhos:

1. **Marcar a conta como confirmada direto no banco** (mais simples):

   ```sql
   UPDATE users SET email_confirmado_em = NOW() WHERE email = 'pessoa@email.com';
   ```

2. **Testar o link de verdade**: gere um token, grave o hash dele e abra o link.

   ```bash
   TOKEN=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
   HASH=$(node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" "$TOKEN")
   echo "UPDATE users SET email_confirmacao_token_hash='$HASH', email_confirmacao_expira_em=DATE_ADD(NOW(), INTERVAL 1 DAY) WHERE email='pessoa@email.com';"
   echo "http://localhost:3000/confirmar-email?token=$TOKEN"
   ```

   Rode o `UPDATE` impresso no MySQL e abra o link: a tela confirma o e-mail e já entra na conta.

O mesmo vale para a recuperação de senha (`reset_password_token_hash` e `reset_password_expires_at`, link
`/redefinir-senha?token=`).

## Testes de tela com a API

`pnpm --filter frontend test:e2e` sobe a API na porta 3334 com o banco `festival_verao_e2e` (`scripts/e2e-api.mjs`:
cria o banco se faltar, aplica as migrations e roda `db:seed` e `db:seed:exemplo`, sem apagar nada), gera o build do
front e sobe o `next start` na 3200. O projeto `setup` entra como Marina e como a admin Carla e guarda as sessões em
`apps/frontend/e2e/.auth/` (fora do git). Os arquivos enviados nos testes ficam em `apps/backend/storage-e2e/`
(também fora do git). Fora do CI, se já houver algo nas portas 3334 ou 3200, o Playwright reaproveita: pare a API de
desenvolvimento que estiver na 3334 antes de rodar.
