# Código por e-mail no login do painel — design

Data: 12/12/2026. Branch: `feat/codigo-email-painel`, montada em cima da `fix/seguranca` (PR #75), porque usa o campo
`sessoesEncerradasEm` criado lá.

## Por quê

Quem entra no painel (admin geral e gestor de modalidade) vê CPFs, documentos e autorizações de menores. Hoje basta a
senha. Com uma senha vazada (phishing, senha repetida em outro site), qualquer pessoa entra. Um segundo passo, com um
código que chega no e-mail da pessoa, faz a senha sozinha não bastar.

## Objetivos

- Todo login no painel (admin e gestor) pede, depois da senha certa, um código de 6 dígitos enviado por e-mail.
- O navegador onde o código foi digitado fica **lembrado por 30 dias** e não pede código de novo nesse prazo.
- O aparelho lembrado perde a validade quando a pessoa troca a senha, quando a administração redefine a senha dela ou
  quando ela clica em "sair de todos os aparelhos".

## Fora do escopo

- Aplicativo autenticador (TOTP) ou SMS: a escolha foi o e-mail.
- Código para o cidadão: o login dele não muda.
- Tela para listar e remover aparelhos lembrados: "sair de todos os aparelhos" já derruba todos.

## Não pode acontecer

- Um caminho que entregue o token do painel sem o código (por isso o `POST /admin/auth/login` antigo sai).
- O código ou o aparelho guardados em texto puro no banco.
- O SMTP cair e ninguém conseguir entrar no painel, sem nenhuma saída.

## Abordagens consideradas

- **Lembrar o aparelho por 30 dias (escolhida).** O código só aparece no primeiro acesso de cada navegador e depois de
  30 dias. Uma senha roubada continua inútil em outro aparelho, e o dia a dia (check-in no celular, várias entradas
  por dia) não emperra.
- **Código em todo login.** Mais rígido, mas o token do painel vale 8 h, então o gestor pediria código várias vezes
  por dia. Se o e-mail atrasar no dia da prova, o check-in para.
- **Aplicativo autenticador (TOTP).** Não depende do SMTP, mas exige instalar e configurar um app. Descartado pela
  Secretaria.

## Como funciona

### Fluxo

1. A pessoa digita e-mail e senha em `/entrar` (login único, `POST /auth/login`).
2. Se for do painel e a senha estiver certa:
   - **Navegador lembrado e válido:** a API devolve o token, como hoje.
   - **Caso contrário:** a API cria um desafio, manda o código por e-mail e devolve
     `{ tipo: 'codigo', desafio, emailMascarado }`, sem token.
3. O front guarda o desafio num cookie httpOnly de 10 min (`desafio_painel`) e leva a pessoa para `/entrar/codigo`.
4. A pessoa digita o código. `POST /auth/login/codigo { desafio, codigo }` devolve o token do painel e um **token de
   aparelho** novo. O front grava `sessao_admin` e `aparelho_painel` (httpOnly, 30 dias) e segue para o destino.
5. Nos logins seguintes, o front manda o `aparelho_painel` junto da senha (`POST /auth/login { email, senha, aparelho }`).

Senha errada continua dando a mesma mensagem de sempre, com o mesmo bloqueio por tentativas. A senha provisória
(`deveTrocarSenha`) continua obrigando a troca depois da entrada.

### Código

- 6 dígitos (`crypto.randomInt`), com validade de 10 minutos.
- No banco fica só o hash (SHA-256 do id do desafio + código); a comparação usa `timingSafeEqual`.
- 5 códigos errados invalidam o desafio, e a pessoa volta para a senha.
- "Reenviar código" (`POST /auth/login/codigo/reenviar { desafio }`): no máximo 1 a cada 60 s e 3 reenvios por
  desafio. O código novo substitui o anterior.
- O desafio também é opaco e aleatório (32 bytes), guardado só como hash.
- Limite de pedidos por IP nos dois endpoints novos, como no login.

### Aparelho lembrado

- Token aleatório de 32 bytes no cookie `aparelho_painel` (httpOnly, `secure` em produção, `sameSite=lax`, 30 dias).
  No banco fica só o hash, ligado à pessoa do painel.
- Vale se: é da mesma pessoa, não venceu (30 dias desde a criação) e foi criado **depois** de `senhaAlteradaEm` e de
  `sessoesEncerradasEm`. Pessoa desativada não passa da senha.
- Um aparelho lembrado que não vale mais é ignorado: a pessoa recebe código como se fosse um aparelho novo.

### E-mail do código

Enviado na hora, sem passar pela fila (a fila só tentaria de novo depois de 5 min, e o código vence em 10). Texto:
"Seu código para entrar no painel: 123456. Vale por 10 minutos. Se não foi você, troque sua senha." Se o envio
falhar, a pessoa vê "Não foi possível enviar o código agora. Tente de novo em instantes." e o desafio não é criado.

### Saídas de emergência e desenvolvimento

- `PAINEL_CODIGO_EMAIL=desligado` no `apps/api/.env` desliga o código temporariamente, se o SMTP da Prefeitura cair.
  A API registra um aviso no log a cada login sem código. Padrão: ligado.
- **A emergência aparece na tela** para quem usa o painel, e não só no log: `GET /admin/auth/me` passa a trazer
  `codigoEmailDesligado: true`, e o layout do painel mostra, em todas as telas e para admin e gestor, uma faixa
  amarela no topo: "A confirmação por código no e-mail está desligada temporariamente. Qualquer pessoa com a sua senha
  consegue entrar. Avise a TI se você não pediu isso." A faixa tem `role="status"` e sai sozinha quando a variável
  volta ao normal. A tela do código não aparece nesse período, então a faixa é o primeiro aviso depois do login.
- Desenvolvimento sem SMTP e sem `MAIL_CAPTURA_ARQUIVO`: o código aparece no log da API, **só** com
  `NODE_ENV=development`. Em produção, nunca.
- Testes de tela: o código é lido do `emails.jsonl` da API de teste, como já é feito com os links de confirmação.

### Banco (migration nova)

- `codigos_login_painel`: `id`, `admin_id`, `desafio_hash` (único), `codigo_hash`, `expira_em`, `tentativas`,
  `reenvios`, `enviado_em`, `usado_em`, `created_at`.
- `aparelhos_painel`: `id`, `admin_id`, `token_hash` (único), `expira_em`, `ultimo_uso_em`, `created_at`.
- Limpeza: ao criar um desafio ou um aparelho, apaga os vencidos daquela pessoa.

### O que muda em cada parte

- **API:** `AuthService.login` passa a chamar a segunda etapa para quem é do painel. Novo `CodigoPainelService`
  (`admin-auth`) com criar desafio, conferir código, reenviar e validar aparelho. Novos endpoints em `AuthController`.
  Sai o `POST /admin/auth/login`. `MailService` ganha `enviarCodigoPainel` (envio direto, falha de verdade).
- **shared-types:** `RespostaLoginUnico` ganha `{ tipo: 'codigo'; desafio; emailMascarado }` e entra o tipo da resposta
  do código (`AuthAdminResposta & { aparelho }`).
- **Web:** a ação `entrar` manda o cookie `aparelho_painel` e trata a resposta `codigo`. Nova página
  `(acesso)/entrar/codigo` (campo `inputmode="numeric"` e `autocomplete="one-time-code"`, "Reenviar código" e "Usar
  outra conta") com as ações em `app/(acesso)/acoes-codigo.ts`. As funções puras (máscara, validação do código) ficam
  em `src/lib/codigo-painel.ts`. Faixa da emergência no layout do painel (`components/admin/AvisoCodigoDesligado`).
- **Testes:** Jest para o serviço (código certo, errado, vencido, 5 tentativas, reenvio, aparelho válido e invalidado
  por troca de senha e por "sair de todos") e para o login único. Vitest para as funções puras. O setup do e2e da
  Carla passa pelo código e um spec cobre o aparelho lembrado.
- **Docs:** `CLAUDE.md` (endpoints, variáveis), `docs/operacao.md` (emergência do SMTP) e `.env.example`.

## Escolhas minhas (confira)

- Código para **todos** do painel, não só para o admin: por e-mail não há app para configurar, então o atrito é baixo.
- Desafio no cookie httpOnly, e não num campo da página.
- Remover o `POST /admin/auth/login` antigo (o site não usa mais).
- Os números: 10 min de validade, 5 tentativas, 3 reenvios com 60 s de intervalo, 30 dias de aparelho.
- `PAINEL_CODIGO_EMAIL=desligado` como saída de emergência, com a faixa de aviso no painel.
