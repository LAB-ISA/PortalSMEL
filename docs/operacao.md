# Operação

## Contas de exemplo (desenvolvimento)

Depois de `pnpm db:migrate` e `pnpm db:seed`, rode o seed de exemplo (não roda com `NODE_ENV=production`):

```bash
pnpm --filter festival-verao-back db:seed:exemplo
```

Ele cria (ou atualiza) a cidadã **Marina Costa**, `marina.costa@email.com`, senha `festival2027`, já com o e-mail
confirmado, e o dependente **Theo Costa**. Também cria no surf do Festival a categoria **"Exemplo: lista de espera"**,
sem vagas, para ver a fila funcionando (toda inscrição nela entra na lista de espera). O acesso do painel é o admin inicial do `db:seed`
(`ADMIN_INITIAL_EMAIL` / `ADMIN_INITIAL_PASSWORD` do `apps/api/.env`).

**Senha do admin geral:** é sempre a do `ADMIN_INITIAL_PASSWORD`. A API, ao subir, e o `db:seed` gravam essa senha e
nunca pedem troca. O painel não deixa o admin geral trocar a senha: o atalho "Trocar senha" só aparece para gestor, e a
API recusa com 403. Para trocar, mude o `.env` do servidor e reinicie a API. A troca encerra as sessões abertas com a
senha antiga.
Em produção a senha precisa ter **16 caracteres ou mais** e não pode ser a do `.env.example` (a API não sobe). Deixe o
`.env` com `chmod 600` (só o usuário da aplicação lê) e troque a senha a cada temporada.

## Segurança do login e das sessões

- **Senha errada:** 5 erros seguidos do mesmo endereço (IP) numa conta bloqueiam **só aquele endereço** naquela conta
  por 15 minutos; a pessoa continua entrando de outro lugar. Se a conta somar 50 erros seguidos, de vários lugares, ela
  fica bloqueada 15 minutos e o log da API registra o aviso. "Esqueci minha senha" e o Atendimento desbloqueiam na hora.
  Reiniciar a API zera a contagem por endereço. Ver `docs/adr/0003-bloqueio-de-login-por-conta-e-ip.md`.
- **Senha nova** (cadastro, convite, redefinição, gestor e troca do painel): 8 caracteres ou mais, com letras e
  números, e nada de senha comum (`senha123`, `abc12345`...). A regra é a mesma no site e na API (`problemaDaSenha`).
- **Sair** encerra a sessão na API também (o token deixa de valer mesmo que alguém tenha copiado o cookie). Ver
  `docs/adr/0002-sair-com-lista-de-tokens-revogados.md`.
- **Variáveis só de teste:** com `NODE_ENV=production`, a API não sobe se `MAIL_CAPTURA_ARQUIVO` ou `THROTTLE_LIMIT`
  estiverem preenchidas.
- **Avisos em massa:** o gestor só manda links do site, da Prefeitura (`saquarema.rj.gov.br`) ou do `gov.br`; a
  administração geral manda qualquer link. A confirmação do envio lista os links e avisa dos que saem do site.
- **CPF no painel:** a lista de inscrições (check-in, gaveta da inscrição) mostra o CPF mascarado (`***.456.789-**`). A
  busca do check-in aceita o CPF inteiro ou parte dos dígitos do meio. A consulta por CPF no balcão fica no Histórico.
  A planilha do evento continua com o CPF inteiro (uso oficial; guarde com cuidado).

## Dados de exemplo: só em desenvolvimento e nos testes

O seed de exemplo também cria conteúdo fictício: a **Corrida de Saquarema 2027**, a **Copa Saquarema de Futsal 2026**
(com resultados), 3 projetos (Escolinha de Surf, Vôlei de Praia Infantil, Ginástica na Melhor Idade) e 4 notícias. Ele
existe para o desenvolvimento e os testes de tela, que dependem desses dados. **Nunca rode `db:seed:exemplo` no
servidor**: em produção só roda o `db:seed`, que cria o Festival de Verão, o admin inicial e os tipos de documento.

Se o seed de exemplo rodou por engano num banco de produção ou de homologação, apague só o que ele criou (na pasta
`apps/api`, com o `DATABASE_URL` daquele banco):

```bash
pnpm db:limpar-exemplo            # mostra quanto de cada coisa sairia; não apaga nada
pnpm db:limpar-exemplo --apagar   # apaga numa transação e depois remove os arquivos
```

Saem os dois eventos de exemplo (modalidades, categorias, inscrições e resultados), os 3 projetos (turmas e
matrículas), as 4 notícias, a categoria "Exemplo: lista de espera" do surf do Festival (com quem estiver nela) e a conta
da Marina Costa (só se e-mail **e** CPF baterem), com o Theo e os documentos. O Festival e as contas reais ficam.
Faça o backup antes.

## Banco atualizado no `pnpm dev`

Antes de subir os servidores, o `pnpm dev` confere o banco (`prisma migrate status`) e aplica as migrations que
faltarem (`prisma migrate deploy`). Ele só aplica migrations versionadas, nunca apaga dados. Se não der para conferir
(banco fora do ar, por exemplo), avisa e sobe mesmo assim. Para rodar à mão, use os scripts do backend
(`pnpm --filter festival-verao-back db:deploy`), nunca `npx prisma` na raiz: o `npx` baixa outra versão do Prisma.

Depois, o site (Next) só sobe quando a API responde em `/api/health` (`scripts/esperar-api.mjs`). Sem isso, a aba
aberta no navegador recarregava antes da API e mostrava "Não foi possível falar com o servidor". Se a API não subir em
90 s, o site sobe assim mesmo e o terminal avisa. Quando o `API_URL` aponta para outro servidor, o site não espera.

## O que fazer hoje (entrada do painel)

No topo de `/admin`, a lista **O que fazer hoje** junta o que espera por alguém, com o link para a tela que resolve.
Primeiro vem o que vence nas próximas 24 h (convocações da fila e inscrições no fim dos 7 dias), porque a vaga passa
para outra pessoa se ninguém agir. Depois, os documentos esperando análise e as categorias quase lotadas (restam até 2
vagas ou 10% delas, o que for maior). O gestor de modalidade vê só o que é das modalidades dele. A linha some sozinha
quando a situação muda.

## Gestores de modalidade

Quem cuida de uma modalidade (gestor) vê e analisa só os documentos e as inscrições dela. Só a administração geral
cadastra gestores:

1. No painel, **Gestores** › Novo gestor: nome, e-mail e uma senha provisória (o botão **Gerar senha** sorteia uma).
   Repasse o e-mail e a senha ao gestor por um canal seguro.
2. Na tela da modalidade (Eventos › Modalidades › Editar), em **Quem cuida desta modalidade**, escolha o gestor.
3. No primeiro acesso o painel leva o gestor para **Trocar a senha** e não abre nada antes disso (a API também
   recusa, com `403 TROCAR_SENHA`). Enquanto ele não troca, a lista mostra "Aguardando o primeiro acesso".

Esqueceu a senha: em Gestores › **Nova senha provisória**. As sessões abertas caem e a troca volta a ser obrigatória.
Quem sai da equipe: **Desativar** (ele não entra mais; as modalidades dele continuam com a administração geral, que pode
escolher outro gestor). Qualquer pessoa do painel troca a própria senha pelo link **Trocar senha** no menu.

## Código do painel por e-mail

Quem entra no painel (admin e gestores) digita a senha e, num navegador novo, um código de 6 números que chega no
e-mail (assunto "Seu código para entrar no painel"):

- O código vale por **10 minutos** e aceita **5 tentativas**. "Reenviar código" manda outro (1 por minuto, até 3).
  Vencido ou com erros demais, a tela volta para o login com o aviso e é só entrar de novo.
- Depois do código, o navegador fica **lembrado por 30 dias** e entra só com a senha. Trocar a senha ou usar
  **Sair de todos os aparelhos** (menu do usuário no painel) esquece todos os navegadores: o código volta a ser pedido.
- O cidadão não passa por isso: o código é só do painel.
- Em desenvolvimento, sem SMTP nem `MAIL_CAPTURA_ARQUIVO`, o código aparece no log da API
  (`Código do painel para ...`). Em produção, sem SMTP o login do painel falha: ligue o SMTP.

**Emergência (SMTP fora do ar):** ponha `PAINEL_CODIGO_EMAIL=desligado` no `apps/api/.env` e reinicie a API
(`pm2 restart`). O painel volta a entrar só com a senha, a API registra um aviso no log a cada login e **todas as telas do
painel mostram uma faixa amarela** dizendo que a confirmação está desligada. Quando o e-mail voltar, apague a variável e
reinicie de novo: a faixa some e o código volta.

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

## Abrir as inscrições num horário marcado

- No painel, na área do evento › **Dados**, preencha **Inscrições abrem em** e, se quiser, **Inscrições fecham em**
  (data e hora de Brasília). Vale para todas as modalidades e categorias do evento, inclusive as criadas depois.
  Vazio = sem limite.
- Antes da hora, o site mostra "Abre em 20/12 às 9h" no topo do evento, nos cartões das modalidades e em cada
  categoria, e a API recusa a inscrição. Faltando menos de 24 horas, a página aberta se atualiza sozinha na hora e o
  botão de inscrição aparece; quem chegar depois já vê aberto (a situação é calculada a cada pedido, não no cache).
- Se alguma categoria tiver datas próprias (só pelo código, em `apps/api/prisma/conteudo/`), valem as duas juntas:
  abre no horário mais tarde e fecha no mais cedo.

## Inscrições: prazos, fila e e-mails

- **Prazo de 7 dias** para completar a inscrição (equipe, autorizações e documentos), contado de quando ela é criada
  (ou de quando a vaga da fila é confirmada). O prazo para quando tudo foi enviado (em análise). Um documento recusado
  depois disso dá mais 7 dias.
- **Lista de espera:** quando uma vaga abre (cancelamento, prazo vencido ou aumento de vagas no painel), a primeira da
  fila fica com a vaga reservada e tem **48 horas** para confirmar em Minha conta. Sem confirmar, perde a vaga e ela
  passa para a próxima.
- A tarefa que vence prazos, avisa 24 h antes e passa as vagas roda **a cada 15 minutos** dentro da API (não precisa
  de cron no servidor). Rodar em mais de um processo não causa problema.
- **Link da equipe:** fica na página da inscrição do responsável, que pode gerar outro (o anterior para de valer).
- **Sem SMTP**, os avisos (convite aceito, autorização do menor, prazo, vaga aberta) não saem; aparece só um aviso no
  log. Para testar os links sem SMTP, defina `MAIL_CAPTURA_ARQUIVO=/caminho/emails.jsonl` no `apps/api/.env`: cada
  e-mail vira uma linha JSON nesse arquivo, com o link no texto. Não use em produção.

## Documentos exigidos: pedir um documento novo

- **Tipo novo** (ex.: carteira da federação): a administração geral cadastra em **Painel › Tipos de documento**. Lá ela
  escolhe se o documento **vale para todas as inscrições** (fica no perfil, como o RG) ou se é **um por inscrição**
  (como um termo assinado). Essa escolha não muda depois. Dá para editar o nome e a explicação, e desativar um tipo
  que nenhuma modalidade ou turma pede mais. Não precisa mexer no código; o seed não renomeia o que foi editado.
- **Pedir na modalidade:** na tela da modalidade, marque o documento em "Documentos exigidos" e salve. Vale **na hora
  para quem já está inscrito**, inclusive quem já estava confirmado:
  - se alguém ainda não tem o documento, o painel **avisa antes de salvar** quantas inscrições mudam (e quantas
    estavam confirmadas) e só salva depois de "Salvar e avisar os inscritos";
  - essas inscrições voltam para "faltam documentos", ganham **pelo menos 7 dias** de prazo, recebem um registro na
    linha do tempo ("A modalidade passou a pedir: …") e cada responsável recebe **um e-mail**;
  - quem não enviar no prazo tem a inscrição cancelada e a vaga vai para a lista de espera;
  - quem já tem o documento aprovado no perfil não é afetado; quem está na lista de espera passa a precisar dele
    quando for chamado.
- **Tirar um documento** da modalidade recalcula na hora (quem só faltava aquele pode ficar confirmado), sem aviso.

## Avisos aos inscritos e lembrete da prova

- **Aviso em massa:** no painel, dentro do evento, **Avisos**.
  - Escolha a modalidade, a categoria (ou todas) e se a lista de espera entra.
  - **Revisar o envio** mostra para quantas pessoas vai (o responsável e os atletas com conta, um e-mail por pessoa).
    **Confirmar e enviar** manda.
  - Os e-mails saem pela fila em segundo plano. O histórico embaixo mostra quem mandou, quando e quantos já saíram,
    estão na fila ou não foram entregues.
  - O gestor só avisa as modalidades dele.
- **Lembrete da véspera:** de hora em hora, das 9h às 20h (horário de Brasília), as inscrições confirmadas cuja prova
  é amanhã recebem horário, local com link do mapa e o que levar. Cada inscrição recebe uma vez só
  (`inscricoes.lembrete_enviado_em`). Só funciona para modalidades com a **data da prova** preenchida.
- **Adicionar ao calendário:** a página da modalidade e o detalhe da inscrição têm os botões Google Agenda e `.ics`
  (`/agenda/<evento>/<modalidade>`).
- **Fila de e-mails:** se o SMTP falhar, o aviso é tentado de novo (veja `infra/README.md`, seção E-mail).

## Check-in no dia da prova

No painel, dentro do evento, **Check-in** mostra só as inscrições confirmadas, uma categoria por vez. A busca procura no
evento todo (nome, equipe, protocolo ou CPF), porque quem chega nem sempre sabe a categoria. Um toque marca **Chegou** ou
**Faltou**, e **Desfazer** volta para "aguardando". O gestor de modalidade vê só as modalidades dele.

- **QR do comprovante:** o atleta confirmado tem em Minha conta › Inscrições › **Ver o comprovante** uma página para
  imprimir ou salvar em PDF, com um QR. A câmera do celular de quem faz o check-in abre o link do QR já na inscrição
  (o painel pede login). O QR usa `SITE_URL` do `apps/web/.env.local`; vazio, usa o endereço do próprio acesso.
  Em produção, preencha com o endereço público do site.
- **Sem sinal:** antes da prova, use **Imprimir súmula** no check-in (uma categoria) ou abra `/admin/sumula/<evento>`
  (todas, uma por página). Depois, passe as marcações para o check-in.

## Inscrição no balcão

Para quem chega à Secretaria sem conseguir se inscrever pelo site. No painel, dentro do evento, **Inscrição no balcão**:

1. **Pessoa:** digite o CPF. Se a conta existe, aparece o nome (o e-mail vem mascarado). Se não existe, preencha nome,
   data de nascimento (18 anos ou mais) e, se a pessoa tiver, e-mail e telefone. A conta nasce com o e-mail já
   confirmado e uma senha aleatória; com e-mail, a pessoa recebe um aviso para criar a senha em "Esqueci a senha".
   Sem e-mail, a conta usa um endereço técnico (`<cpf>@sem-email.invalid`) e o sistema não manda nada para ela.
2. **Inscrição:** escolha a categoria e marque as declarações que a pessoa fez (regulamento e termo são obrigatórios).
   Valem as mesmas regras do site: idade, vagas e lista de espera, CPF repetido e prazo de 7 dias para os documentos.
   O histórico registra "Feita no balcão por <quem atendeu>". Em dupla ou equipe, o balcão inscreve só o adulto que
   está ali; a tela mostra o link para os outros atletas entrarem.
3. **Documentos:** um campo por documento pedido (foto pelo celular ou arquivo, JPG, PNG, WebP ou PDF). Eles seguem
   para a análise normal em **Documentos**.

O gestor de modalidade só inscreve nas modalidades dele. Se a pessoa sem e-mail quiser acessar a conta depois, a
administração troca o e-mail dela no banco e ela usa "Esqueci a senha".

## Site público: prévia dos links, sitemap e robots

- **Prévia no WhatsApp e nas redes:** evento, modalidade e notícia mandam título, resumo e foto (Open Graph). A foto é
  a capa do evento ou da notícia (a modalidade usa a do evento); sem capa, a foto padrão da página. Os endereços saem
  de `SITE_URL` (`apps/web/.env.local`): em produção, preencha com o endereço público, senão a prévia aponta para
  o endereço interno. O WhatsApp guarda a prévia por um tempo: depois de trocar a capa, a prévia nova pode demorar.
- **`/sitemap.xml`** lista as páginas públicas, eventos, modalidades, projetos e notícias publicados. **`/robots.txt`**
  bloqueia o painel, a área logada, a inscrição e os links pessoais (convite, autorização, documentos).

## Para quem se inscreve

- **"Qual categoria é a minha?":** logada, a pessoa vê na modalidade as categorias que servem para ela e para os
  dependentes (idade do ano da prova e gênero do cadastro) e as outras atrás de "Ver as outras categorias". Quando a
  categoria foi cadastrada como livre ou mista, o gênero sai do nome ("Masculino Sub 12"). É só uma ajuda: quem
  confere a idade na inscrição é a API.
- **Pendências na Minha conta:** o topo da visão geral diz qual documento falta, em qual inscrição, até quando
  ("faltam 3 dias", "vence hoje") e tem o botão **Enviar agora**; vaga aberta na fila aparece com **Confirmar vaga**.
- **Foto pela câmera:** no celular, o envio de documento tem **Tirar foto**, que abre a câmera. Foto acima de 1,5 MB
  ou de 2000 px é reduzida no próprio celular (JPEG, até 2000 px) antes de sair; PDF vai como está.

## Categorias em lote e planilha do evento

- **Várias categorias de uma vez:** em Categorias e vagas › modalidade, escreva um nome por linha no campo Nome (até
  30). Todas nascem com o gênero, as idades, os atletas e as vagas do formulário. Se algum nome já existir na
  modalidade (ou se repetir na lista), nenhuma é criada e a mensagem diz qual nome deu problema.
- **Duplicar:** o botão no cartão da categoria preenche o formulário com os ajustes dela e o nome "<nome> (cópia)".
  Troque o nome e clique em Criar.
- **Planilha do evento inteiro:** em Relatórios, **Baixar planilha do evento** gera um CSV único (uma linha por
  atleta, sem as inscrições canceladas), com Modalidade e Categoria na frente. O gestor recebe só as modalidades dele.

## WhatsApp por botão

Não há integração com a API do WhatsApp (sem token, sem fila, sem custo). A organização vê um botão **"Chamar no
WhatsApp"** / **"Avisar no WhatsApp"** que abre `https://wa.me/<número>?text=<mensagem>` com a mensagem pronta; quem envia é
a pessoa da organização, do próprio WhatsApp.

- **Lista de espera › Convocadas aguardando confirmação:** "Avisar no WhatsApp" com a vaga, a prova e o prazo para confirmar.
- **Inscrições › gaveta da inscrição, ao lado do telefone da pessoa:** "Chamar no WhatsApp" com os documentos que faltam ou
  foram recusados (e o motivo) e o protocolo.
- O botão só aparece se o telefone puder ser WhatsApp: celular com DDD (9 dígitos, ou 8 no formato antigo); fixo, número
  curto ou DDD inválido não gera link (`src/lib/whatsapp.ts`). O endereço é sempre `wa.me`; só o número (dígitos) e o texto
  (codificado) variam.
- Os textos ficam em `src/lib/whatsapp.ts` (`mensagemConvocacao`, `mensagemDocumentos`); para mudar o jeito de falar,
  é lá.

## Monitoramento e alertas

- **Erro 500 no servidor** manda e-mail para `ALERTA_EMAIL` (vários endereços separados por vírgula): assunto
  `[Portal Esporte e Lazer] Erro 500 em POST /api/rota`, com horário de Brasília e o começo da pilha. O mesmo erro
  (mesmo método, rota e mensagem, ignorando números) só avisa de novo depois de 1 hora, contando quantas vezes repetiu;
  no máximo 10 e-mails por hora. Sem `ALERTA_EMAIL` só vai para o log. O cliente nunca vê a pilha: recebe
  "Erro interno do servidor." sem detalhes.
- **`GET /api/health`** faz um `SELECT 1` com limite de 3 s: 200 com `banco: "ok"`, ou 503 com `banco: "indisponivel"`.
- **Cron de verificação e teste de backup:** `infra/monitoramento/` (passo a passo em `infra/README.md`).
- Testes: `pnpm test:scripts` cobre os dois scripts com um servidor falso e backups de mentira. A restauração real no
  MySQL só roda no servidor (`RESTAURAR=sim`); rode o script uma vez à mão depois de instalar.

## Privacidade e LGPD

- **Política:** `/privacidade` (link no rodapé e no cadastro). O texto fica em `components/site/TextoPrivacidade.tsx`.
  O prazo para apagar documentos que ele cita vem da API (`GET /api/privacidade`, que lê `DOCUMENTOS_RETENCAO_DIAS`),
  então mudar a variável muda o texto também (o cache do site guarda o número por até uma hora).
- **Excluir a conta** (Minha conta › Meus dados › Excluir minha conta, `POST /users/me/excluir` com a senha):
  - cancela as inscrições e matrículas ativas (a vaga volta para a fila, com os avisos de sempre) e tira a pessoa das
    equipes de outros responsáveis;
  - apaga os documentos (linha e arquivo) dela, dos dependentes e dos menores sem conta das inscrições dela, e apaga os dependentes;
  - **anonimiza** o resto, porque inscrições e matrículas precisam continuar existindo para a prestação de contas: a
    conta vira "Conta excluída", os atletas e alunos viram "Participante removido" (sem CPF, contato nem nome; da data
    de nascimento fica só o ano) e o nome some do texto da linha do tempo;
  - adultos com conta que entraram numa equipe dela pelo link **não** são tocados;
  - o e-mail e o CPF ficam livres para um cadastro novo; a pessoa recebe um e-mail de confirmação.
  - Quem não consegue entrar faz o pedido na Secretaria e a administração geral exclui pelo **Atendimento** do painel
    (veja abaixo): mesma exclusão, sem a senha da pessoa, confirmada digitando EXCLUIR.
  - O comentário da pesquisa de satisfação das inscrições dela é apagado; a nota fica, sem ligação com o nome.
- **Prazo para apagar documentos:** todo dia às 3h30 (horário de Brasília) o `RetencaoDocumentosService` apaga o que não tem
  mais uso há mais do que `DOCUMENTOS_RETENCAO_DIAS` dias (padrão 90, nunca menos de 30):
  - documento de uma inscrição: quando o evento terminou ou a inscrição foi cancelada ou recusada há mais do que o prazo;
  - documento de uma matrícula: quando a matrícula foi cancelada há mais do que o prazo;
  - documento do perfil (RG): quando está parado há mais do que o prazo e a pessoa não tem inscrição ativa em evento que
    ainda não passou do prazo, nem matrícula ativa.
  Quem precisar de novo envia de novo. O que foi apagado não volta; o backup do banco e dos documentos (`infra/`) tem o que
  existia na data dele, então apague também dos backups antigos se a Secretaria exigir.

## Atendimento no painel

`/admin/atendimento` (só a administração geral) resolve o que a pessoa não consegue resolver sozinha:

- **Procurar** pelo nome, pelos números do CPF ou por parte do e-mail (mínimo 3 caracteres, até 20 contas). O CPF
  aparece mascarado (`***.456.789-**`): confira com a pessoa a data de nascimento antes de mexer na conta.
- **Reenviar a confirmação do e-mail**: manda um link novo (24 h), sem a espera de 1 minuto do reenvio do site. Não
  aparece para conta já confirmada nem para conta do balcão sem e-mail.
- **Desbloquear o login**: zera as tentativas de senha errada (aparece só enquanto o bloqueio de 15 minutos vale).
- **Excluir a conta a pedido**: a mesma exclusão da LGPD descrita acima, sem pedir a senha da pessoa.

Cada ação fica no **Histórico** (sem o nome da pessoa). Corrigir CPF ou data de nascimento continua por chamado à
administração do site.

## Histórico do atleta e resultados

Minha conta › **Meu histórico** mostra as participações confirmadas da pessoa e dos dependentes, por ano, com a
presença, a colocação e o certificado. A colocação só aparece quando o resultado está **publicado** e o nome lançado
é o de uma inscrição confirmada da categoria.

Ao lançar a classificação final no painel, o campo sugere os inscritos. Cada nome mostra **Inscrito** (entra no
histórico) ou **Fora da lista** (aceito no resultado, mas não entra no histórico de ninguém). Se dois inscritos têm o
mesmo nome na categoria e a categoria não tem chaveamento, nenhum dos dois é ligado pelo nome: numa categoria de
equipes, troque o nome da equipe de um deles e salve de novo; numa individual, os dois ficam de fora do histórico. Na
categoria com chaveamento, a ligação vem da chave, que sabe quem é cada um mesmo com nomes iguais ("Lucas Silva" e
"Lucas Silva (2)"). Depois de ligado, o colocado continua ligado ao salvar e publicar de novo, mesmo se a equipe mudar
de nome, enquanto a inscrição seguir confirmada (cancelada perde a ligação).

Resultados lançados antes dessa mudança só se ligam quando forem salvos de novo. Para ligar todos de uma vez no
servidor (depois do deploy):

```bash
pnpm --filter festival-verao-back db:ligar-resultados             # prévia: quantos colocados ligaria por categoria
pnpm --filter festival-verao-back db:ligar-resultados -- --gravar  # grava
```

## Placar ao vivo: registro, histórico e cache

Desde a etapa 1 do placar ao vivo, cada placar lançado no chaveamento grava três coisas na mesma transação:

- o bloco `chaveamentos.placares`, que a chave e os Resultados continuam usando como antes;
- o registro da partida em `partidas_placar`, com versão, estado e hora de finalização;
- uma linha em `placar_alteracoes` com quem fez, quando, o valor de antes e o novo. Essa tabela nunca é editada nem
  apagada, nem quando o placar é apagado ou o sorteio é refeito.

Cada operação também aparece no Histórico de ações do painel (placar lançado, parcial, finalizado, corrigido ou
apagado).

**Controle de Partidas** (Painel > Chaveamento > Controle de Partidas). A partida é iniciada (grava 0 x 0 e a hora),
marcada com os botões +1 e −1, pausada, retomada e finalizada. Ponto só entra com a partida em andamento; o parcial
não avança na chave nem vai para os Resultados. Cada ponto fica em uma linha do histórico do placar.

**Quem pode.** Administrador do Site e o Gestor da modalidade. Quem inicia fica responsável; os outros acompanham. A
Administração assume quando quiser; o Gestor assume se o responsável liberar ou ficar 1 minuto sem sinal. Partida
finalizada: o Gestor pede a correção com o motivo (estado "Em revisão", o público segue vendo o resultado anterior) e a
Administração aprova ou recusa. A Administração também corrige direto. **Atenção:** se o resultado da categoria já foi
publicado, uma correção aprovada ou direta aparece para o público na hora.

**Duas pessoas ao mesmo tempo.** Todo pedido leva a versão da partida que estava na tela. Se outra pessoa salvou antes
(ou se a versão não vem), a API recusa (409), não grava nada e a tela mostra o valor atual e quem mudou. As transações
usam READ COMMITTED para que a leitura depois da trava da categoria veja o que acabou de ser gravado.

**Ao publicar esta versão:** faça fora do horário de jogos (telas antigas abertas passam a ser recusadas), rode
`db:deploy` (migration `20261231160000_controle_de_partidas`) e atualize o nginx com a regra de `/ao-vivo/<evento>/avisos`.

**Placares antigos.** A migration `20261231150000_placar_registro_historico` copia os placares que já existiam para o
registro, marcados como "sem horário" (`sem_horario = 1`, `finalizada_em` nulo). A hora deles não é conhecida e não é
inventada; no placar ao vivo eles aparecem depois dos que têm hora.

**Conferir.** Para ver se o bloco e o registro dizem a mesma coisa (só lê):

```bash
pnpm --filter festival-verao-back db:conferir-placares
```

**Cache e tempo real.** O placar ao vivo público fica até 5 s na memória da API, por evento, e é apagado na hora quando
um placar, estado, agenda, sorteio ou substituição muda. No mesmo momento a API avisa por SSE as páginas abertas
(`/ao-vivo/<evento>/avisos`), que buscam o conteúdo novo sem recarregar. Sem o aviso, a página pergunta a versão a cada
10 s. Cache e avisos ficam na memória do processo: mantenha a API com `instances: 1`.

**Reverter.**

1. Antes de publicar, faça o backup do banco (`infra/backup.example.sh`).
2. A migration só cria as duas tabelas e copia dados. Voltar a versão anterior do código basta: as tabelas novas ficam
   sem uso e não atrapalham.
3. Só se for preciso tirar as tabelas (perde o histórico do placar):
   `DROP TABLE placar_alteracoes; DROP TABLE partidas_placar;` e apagar a linha da migration em `_prisma_migrations`.

## Galeria de fotos do evento

As fotos ficam na aba **Fotos** da área do evento no painel. Escolha a modalidade (ou "Geral", só a administração
geral), a legenda se quiser (vale para o lote todo) e selecione várias fotos: o navegador reduz cada uma e envia uma por
vez. Se alguma falhar, as outras seguem e o aviso no fim diz qual não foi e por quê. O gestor de modalidade envia,
edita e remove só as fotos das modalidades dele.

- O site mostra as fotos na página do evento (até 12, com "Ver todas"), em `/eventos/<evento>/fotos` (filtro por
  modalidade) e, na página de resultados, as de cada modalidade.
- Limite de **200 fotos por evento**, para não pesar o disco e o backup. A cobertura completa do fotógrafo vai num
  álbum externo (Google Fotos, Flickr, Drive): cole o link em **Álbum completo** (só https) e o site mostra o botão.
- Cada foto vira dois arquivos WebP em `PUBLIC_STORAGE_PATH` (1920 px e a miniatura de 640 px), servidos pelo nginx
  como as capas e incluídos no backup.
- **Pediram para tirar uma foto do ar** (a pessoa aparece e não quer, foto de criança, etc.): ache a foto na aba Fotos
  do evento e clique em **Remover** → **Confirmar remoção**. Os dois arquivos são apagados e o site para de mostrar
  e de servir a foto na hora. Quem já tinha aberto a foto pode continuar vendo a cópia guardada no próprio navegador
  (o nginx manda guardar as imagens públicas por muito tempo); se for o caso, oriente a pessoa a limpar o cache do
  navegador. Envio e remoção ficam no histórico do painel.

## Certificado e pesquisa de satisfação

Quando o check-in marca a presença de uma inscrição confirmada, o detalhe da inscrição (Minha conta) ganha o bloco
**Depois da prova**:

- **Certificado de participação** (`/minha-conta/inscricoes/<id>/certificado`): uma folha em paisagem por atleta, para
  imprimir ou salvar em PDF, com o evento, a modalidade, a categoria, a data e o local.
- **Pesquisa de satisfação**: o responsável dá uma nota de 1 a 5 e, se quiser, um comentário (uma resposta por
  inscrição). Não sai e-mail pedindo a resposta: a pessoa vê a pesquisa quando abre a inscrição.

Na área do evento, **Satisfação** mostra a nota média, a taxa de resposta (respostas ÷ inscrições com presença), a
distribuição das notas e os comentários por modalidade. O gestor vê só as modalidades dele.

## Testes de tela com a API

`pnpm --filter web test:e2e` sobe a API na porta 3334 com o banco `festival_verao_e2e` (`scripts/e2e-api.mjs`:
cria o banco se faltar, aplica as migrations e roda `db:seed` e `db:seed:exemplo`, sem apagar nada), gera o build do
front e sobe o `next start` na 3200. O projeto `setup` entra como Marina e como a admin Carla e guarda as sessões em
`apps/web/e2e/.auth/` (fora do git). Os arquivos enviados nos testes ficam em `apps/api/storage-e2e/`
(também fora do git), assim como os e-mails da API de teste (`apps/api/storage-e2e/emails.jsonl`, de onde os testes
leem os links de confirmação e de autorização). Os testes de inscrição criam contas novas a cada execução e cancelam o
que inscreveram no fim. Cadastro e confirmação de e-mail têm limite por IP; por isso a API de teste confia no proxy
(`TRUST_PROXY=true`) e cada conta criada manda um `X-Forwarded-For` próprio (`e2e/contas.ts`). Fora do CI, se já houver algo nas portas 3334 ou 3200, o Playwright reaproveita: pare a API de
desenvolvimento que estiver na 3334 antes de rodar.

## Teste de carga da abertura das inscrições

Simula a abertura: muita gente pedindo vaga na mesma categoria no mesmo segundo. Roda **só no banco de teste** (o nome
precisa terminar em `_e2e`; o script recusa outro), porque cria e apaga dados.

1. Suba a API de teste: `node scripts/e2e-api.mjs` (porta 3334, banco `festival_verao_e2e`).
2. Em outro terminal: `pnpm carga:abertura` (300 contas, 20 vagas) ou `pnpm carga:abertura -- --contas 500 --vagas 50`
   (até 500 contas).

O script cria um evento de teste publicado e fechado, uma categoria com as vagas pedidas (com os mesmos documentos de
uma modalidade do Festival) e as contas confirmadas direto no banco. Faz o login de todas antes, marca a abertura para
dali a 3 s e, na hora, todas mandam `POST /inscricoes` juntas. No fim mostra os tempos (mediana, p95, máximo), a
contagem por código HTTP e confere no banco: vagas ocupadas nunca passam do limite, fila só com as vagas cheias,
ninguém inscrito duas vezes, cada resposta 201 com a inscrição gravada, nenhum erro 5xx. Apaga tudo o que criou, mesmo
quando algo falha no meio; sai com código 1 se alguma conferência falhar.

As conexões são reaproveitadas, até 100 abertas ao mesmo tempo (como o servidor do Next faz com a API). Sem isso, num
Mac, centenas de conexões novas no mesmo instante passam da fila do sistema (`kern.ipc.somaxconn`, 128) e voltam
`ECONNREFUSED` sem chegar na API. No servidor Linux essa fila é de 4096 e o nginx fica na frente.

## Publicar um evento ou projeto novo

Eventos e projetos são criados pela equipe do site, no código, para cada página ter o visual feito à mão. O painel
não cria evento nem projeto, mas cria e edita as modalidades e as categorias dentro de um evento que já existe.

1. **Dados.** Crie `apps/api/prisma/conteudo/<nome>.ts` exportando um `DadosEvento` (ou `DadosProjeto`), no molde
   de `festival-2027.ts` (os exemplos de `conteudo/exemplo/` mostram evento simples, projeto com turmas e notícias).
   O `slug` vira o endereço (`/eventos/<slug>`). Ali ficam a aparência do evento (cor, ícone, logo), a aparência
   inicial de cada modalidade (cor, ícone, pictograma), `publicado` e `destaque`.
2. **Seed.** Acrescente uma linha `await semearEvento(prisma, MEU_EVENTO)` (ou `semearProjeto`) em
   `apps/api/prisma/seed.ts`.
3. **Página.** O evento já aparece com a página padrão (`PaginaEvento`). Se ele tiver visual próprio, como o Festival,
   crie o componente em `apps/web/src/components/site/eventos/` e escolha-o pelo slug em
   `app/(site)/eventos/[evento]/page.tsx`.
4. **Teste local.** `pnpm db:seed` e abra `/eventos/<slug>` e o painel (`/admin`).
5. **Produção.** Faça o deploy da versão (`infra/README.md`) e rode `pnpm db:seed` no servidor. O evento aparece no
   site e no painel na hora (o cache do site dura poucos minutos).

O seed pode rodar quantas vezes precisar. Ele **não sobrescreve** o que a organização editou pelo painel (textos,
datas, modalidades e a aparência delas, categorias, vagas, prazos e documentos exigidos): no que já existe, só
atualiza a aparência do evento, a ordem, `publicado`, `destaque` e `ativo`.

**Cor e ícone da modalidade** são escolhidos no painel (modalidade › Dados e foto › Aparência e situação): uma das 6
cores do portal e um ícone esportivo do banco de ícones (ou, sem ele, um ícone simples). A modalidade criada pelo
painel nasce com a próxima cor do rodízio e o ícone de bola; a do código nasce com o que está no arquivo do evento.
Depois disso, só o painel muda: o seed não mexe mais na aparência de modalidade que já existe.

**Modalidade sem categoria** (prova nova ainda sem vagas definidas, ou aulão que por enquanto só está na
programação, como os do Festival 2027) aparece no site com dia, horário e local e o aviso de que as inscrições ainda
vão ser divulgadas, sem formato, documentos nem regulamento. Quando a organização cria a primeira categoria pelo
painel (Eventos › Categorias), a página passa a mostrar as vagas e a aceitar inscrições.

**Competição ou aulão:** na tela da modalidade (Eventos › Modalidades › editar), o campo **Tipo** diz se ela é uma
competição ou um aulão. Na página do evento, o botão **Aulões** mostra só os aulões, e Individual, Dupla e Equipe
mostram só as competições (o botão Aulões só aparece se o evento tiver algum). Modalidade nova nasce como competição.

**Perfil da modalidade:** em Eventos › Modalidades, cada modalidade abre um perfil com duas abas. **Dados e foto**
tem os textos, os documentos, quem coordena e a **foto de capa**: a foto enviada ali aparece no cartão e no topo da
página da modalidade, e "Voltar à foto padrão" volta para a foto que já vinha no site (ou para a cor da modalidade,
quando ela não tem foto). **Categorias e vagas** cria e remove categorias e muda as vagas. O gestor só mexe nas
modalidades que coordena.

**Fotos** de capa enviadas pelo painel ficam em `PUBLIC_STORAGE_PATH` (convertidas para WebP) e entram no backup
(`infra/backup.example.sh`).
