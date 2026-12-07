# Dados reais no portal (fim dos mocks): design

Data: 07/12/2026. Escopo: back-end (`apps/backend`, Prisma incluído) e front-end (`apps/frontend`).
O back passou a ser mantido por nós; o parceiro original não mexe mais nele.

## Intenção

Hoje o front inteiro roda com dados fictícios (`apps/frontend/src/lib/dados.ts`, usado em cerca de 40 telas) e o
login, o cadastro e o envio de formulários são de mentira. O objetivo é colocar o portal no ar com dados reais: o
cidadão cria conta, entra, inscreve a si, uma dupla ou uma equipe no Festival, matricula a si ou um dependente numa
turma, guarda os documentos no perfil; a Secretaria publica eventos, projetos, notícias, resultados, fotos e o
Instagram pelo painel e analisa inscrições e documentos.

A regra de produto é **seguir o protótipo do front**. Onde o back atual diverge do protótipo (convite de equipe,
autorização do responsável, documentos reaproveitáveis), o back muda.

## Objetivos

1. Nenhuma tela lê `dados.ts`; o arquivo é removido no fim. Ficam só as funções puras (`portal.ts`, `tabela.ts`,
   `resultados.ts`, `fotos.ts`, `redes.ts`, `conta.ts`).
2. Conta real: cadastro, confirmação de e-mail, login, sair, esqueci/redefinir senha, edição de dados, dependentes e
   documentos do perfil.
3. Conteúdo público vindo da API e editável no painel: eventos, modalidades e categorias, projetos e turmas, notícias,
   resultados, fotos de capa e Instagram.
4. Inscrição no Festival como no protótipo: capitão cria, convida integrantes por e-mail, cada um aceita com a própria
   conta; integrante menor é autorizado pelo responsável por link; prazo de 7 dias para a equipe fechar.
5. Matrícula em turma para si ou para um dependente.
6. Painel do Festival com dados reais: resumo, inscrições, análise de documentos, lista de espera, relatórios e
   exportação.

## Não objetivos

- Pagamento, reserva de quadras, app móvel.
- QR code de check-in (aparece no texto do protótipo; fica para depois, só o texto sai).
- Notificações por WhatsApp/SMS (só e-mail).
- Migrar dados de produção: não há produção ainda; as migrations podem reestruturar tabelas livremente.

## Anti-objetivos (seria falha mesmo funcionando)

- Token de sessão acessível por JavaScript da página (localStorage ou cookie sem `httpOnly`).
- Autorização só no front ou só no guard: toda checagem de dono (inscrição, documento, dependente, convite) fica no
  serviço do back (evitar IDOR).
- Página pública que quebra ou fica em branco quando não há conteúdo cadastrado: todo lugar que listava mock precisa
  de estado vazio digno.
- Vaga presa para sempre por equipe que nunca fecha.
- Documento privado servido por URL pública.

## Abordagens consideradas

1. **Next busca no servidor, sessão em cookie `httpOnly` (escolhida).** Server Components chamam a API do Nest; login,
   cadastro e todos os envios são Server Actions que chamam a API e gravam/limpam o cookie. Conteúdo público usa
   `'use cache'` com `cacheTag`, e as ações do painel invalidam a tag. Token nunca chega ao navegador, SEO preservado,
   casa com o `cacheComponents` já ligado.
2. Navegador chama a API direto, token no `localStorage`: mais simples, mas expõe o token a XSS, perde SEO das páginas
   públicas e exige CORS. Descartada.
3. Next como proxy de todas as chamadas (rotas `/api/*` repassando ao Nest): funciona, mas é uma camada repetida sem
   ganho sobre a 1. Descartada. Exceção: download de arquivo privado e upload grande podem passar por Route Handler
   do Next que repassa o cookie (ver "Arquivos").

## Etapas (uma branch e um PR por etapa, nesta ordem)

1. `feat/conta-real` — infraestrutura de integração + conta.
2. `feat/conteudo-publico` — eventos, modalidades, projetos/turmas, notícias, resultados, fotos, redes (público + painel).
3. `feat/inscricao-festival` — inscrição com convite, autorização, documentos do perfil, prazo, lista de espera.
4. `feat/matricula-turmas` — matrícula em turma para si ou dependente.
5. `feat/painel-festival` — painel do Festival com dados reais; remoção final de `dados.ts`.
6. `feat/login-unico` — um login só para cidadão e organização; o painel deixa de ter tela de login própria
   (detalhes em "7. Login único").

Cada etapa tem o próprio plano em `docs/superpowers/plans/`, termina com `pnpm build && pnpm test && pnpm lint` verdes
e atualiza `CLAUDE.md` e `docs/roadmap.md`.

## Decisões de produto (do Vinicius)

- Fazer tudo agora, inclusive o back que falta.
- Seguir o protótipo: convite com aceite, autorização do responsável por link, documentos reaproveitáveis no perfil.
- Prazo de **7 dias** para a equipe fechar (todos aceitarem, autorizações dadas e documentos enviados).
- Turma não é só para criança (pode ser "estreantes" adultos): matrícula é para si ou para um dependente do perfil.
- Ordem das etapas acima.

## Desenho

### 1. Integração front ↔ API (etapa 1, base de tudo)

- `apps/frontend/src/lib/api/` (servidor apenas, `import 'server-only'`): `cliente.ts` com `api<T>(caminho, opções)`
  que monta a URL a partir de `API_URL` (variável de servidor, nunca dado do usuário), repassa o token do cookie quando
  pedido, converte erro da API (`{ message }` em pt-BR) em `ErroApi` com status e mensagem.
- Um arquivo por assunto (`eventos.ts`, `noticias.ts`, `conta.ts`...) com as funções que as páginas usam, no lugar das
  de `dados.ts`. Funções públicas têm `'use cache'` + `cacheTag('<assunto>')` + `cacheLife` curto; funções da pessoa
  logada não usam cache.
- Sessão: cookies `sessao` (cidadão) e `sessao_admin` (painel), `httpOnly`, `secure` em produção, `sameSite=lax`,
  validade igual à do JWT. `proxy.ts` (antigo middleware no Next 16; conferir em `node_modules/next/dist/docs/`)
  redireciona `/minha-conta/*` sem `sessao` para `/entrar?volta=...` e `/admin/*` sem `sessao_admin` para
  `/admin/login`. O back continua sendo a autoridade: token inválido ⇒ 401 ⇒ o front limpa o cookie e redireciona.
- Formulários: Server Actions com `useActionState`, validação no front com as funções já existentes (`conta.ts` etc.)
  e validação definitiva no back (class-validator, como o back já faz). Erro da API aparece no formulário.
- Ações do painel chamam `updateTag`/`revalidateTag` da tag afetada depois da resposta OK.
- Tipos de contrato (respostas da API) vão para `packages/shared-types`; o back usa nos retornos dos serviços e o
  front nas funções de `lib/api`. `src/lib/tipos.ts` encolhe até sobrar só o que é visual (`CorOnda`, `NomeIcone`).
- Variáveis novas: front `API_URL` (ex.: `http://localhost:3333/api`); back `PUBLIC_STORAGE_PATH`,
  `PUBLIC_FILES_URL`, `EMAIL_CONFIRMATION_EXPIRES_HOURS`. `.env.example` atualizado.

### 2. Conta (etapa 1)

- **Usuário**: ganha `telefone`, `cidade`, `genero` (opcional: feminino, masculino, outro, prefiro não dizer — usado
  nos relatórios por gênero) e `emailConfirmadoEm`.
- **Cadastro** cria conta não confirmada e envia link de confirmação (24 h, token com hash, como o de redefinir
  senha). Tela "Confira seu e-mail" do protótipo passa a ser real, com "Reenviar e-mail" (com limite de frequência).
  **Login de conta não confirmada é recusado** com mensagem e botão de reenviar. Continua valendo a regra atual do
  back: conta só para maiores de 18; menores entram como dependentes ou como integrantes autorizados.
- `GET/PATCH /users/me` (nome, telefone, cidade, gênero; CPF, e-mail e nascimento não mudam por aqui, como diz a tela),
  `POST /users/confirmar-email`, `POST /users/reenviar-confirmacao`.
- **Dependentes** (`Dependente`: responsável, nome, CPF, nascimento, gênero). CRUD em `/users/me/dependentes`,
  sempre filtrado pelo responsável logado. Nova aba "Dependentes" em Minha conta.
- **Documentos do perfil** (`DocumentoPessoa`): dono é um usuário **ou** um dependente **ou** um integrante menor sem
  conta (ver etapa 3); tipo vem de `TipoDocumento`; arquivo em storage privado; status `PENDENTE | EM_ANALISE |
  APROVADO | RECUSADO` com motivo. A aba "Documentos" lista os do usuário e dos dependentes, com envio/troca.
- **Login do painel** (`/admin/login`) passa a usar `POST /admin/auth/login`; o cabeçalho mostra o admin real
  (`/admin/auth/me`) e o papel.

### 3. Conteúdo público + painel (etapa 2)

Modelos novos/alterados (Prisma):

- `Evento`: slug, nome, edição, resumo, período (texto), local, dataInicio, dataFim, inscricoesAte, destaque,
  imagem (foto de capa), identidade visual (cor principal, cor do texto, logo; opcional). `situacao` é calculada das
  datas, não gravada.
- `Modalidade`: ganha `eventoId` (obrigatório), `formato` (individual/dupla/equipe), `atletasMin/Max`, `cor`, `icone`,
  `dataProva` (dia, para o calendário) e a lista de documentos exigidos (`ModalidadeDocumento` → `TipoDocumento`).
  Os campos atuais (`local`, `dataResumo`, `horarioResumo`, contato, coordenador) ficam.
- `Categoria`: ganha `descricao` e `genero`. **A categoria é a regra** (decisão do builder check): continuam nela os
  campos numéricos `idadeMinima/Maxima` e `inscricoesInicio/Fim/Abertas`, e `tamanhoEquipe` vira `atletasMin/Max`.
  A `faixaEtaria` em texto do front é derivada das idades. Na modalidade, `formato` e `atletasMin/Max` são só o
  resumo para a vitrine (calculados das categorias), e `Evento.inscricoesAte` é o maior `inscricoesFim` das
  categorias. Inscritos e lista de espera são contagens, não colunas.
- `TipoDocumento`: nome, descrição, `reaproveitavel` (RG sim; termo assinado do evento não — vale por inscrição),
  `exigeModelo` (link do modelo para baixar, ex.: termo do menor que o back já gera em PDF). Seed com os tipos atuais.
- `Projeto` (slug, nome, resumo, descrição, público, responsável, WhatsApp, ícone, imagem) e `Turma` (nome, dias da
  semana, horário, local, faixa etária, idade mínima/máxima opcionais, vagas, matrículas abertas, documentos exigidos).
- `Noticia`: slug, título, data, resumo, corpo (parágrafos em texto; sem HTML livre), imagem, evento opcional,
  `publicada`.
- `Resultado`: por categoria — classificação, grupos e mata-mata gravados como JSON validado no back com as mesmas
  regras de `src/lib/resultados.ts` (a função é portada para o back; os testes das duas devem bater). `publicado`.
- `FotoCapa`: chave do lugar (home, eventos, projetos...), arquivo público, descrição (texto alternativo).
- `Configuracao` (chave/valor): `instagram`.

API pública (sem login, só itens publicados/ativos): `GET /eventos`, `/eventos/:slug` (com modalidades e categorias e
contagens), `/eventos/:slug/modalidades/:slug`, `/projetos`, `/projetos/:slug`, `/noticias`, `/noticias/:slug`,
`/resultados?evento=`, `/calendario?ano=`, `/fotos`, `/redes`. `/modalidades/*` atuais continuam funcionando enquanto
o front migra e saem no fim da etapa.

Painel (só `ADMIN`; `GESTOR_MODALIDADE` edita apenas as categorias/resultados das modalidades que coordena, checado no
serviço): CRUD de eventos, modalidades e categorias (telas existentes ligadas), projetos e turmas (**telas novas**),
notícias (**telas novas**), resultados (editor existente ligado), fotos (tela existente ligada ao upload), redes (tela
existente ligada). As telas novas seguem o visual do painel atual.

Seed: admin inicial, tipos de documento e a estrutura do Festival 2027 (evento, modalidades, categorias) que hoje está
no seed do back. Notícias, projetos e resultados fictícios **não** vão para o seed principal; vão para um
`seed:exemplo` usado só em dev e no e2e.

### 4. Inscrição no Festival (etapa 3)

- **Quem inscreve pode não competir** (decisão do Vinicius): o responsável pela inscrição (logado, maior de 18;
  chamado de "capitão" nas telas quando compete) marca "vou competir" ou "sou só o responsável"
  (`representanteNaEquipe`, que o back já tem). Se compete, conta em `atletasMin/Max` e passa pela regra de idade da
  categoria; se não, fica fora da contagem e só administra a inscrição. Assim um pai inscreve o filho dependente numa
  categoria individual de base, e um técnico inscreve uma equipe sub-17 inteira.
- O responsável escolhe a categoria, dá o nome da equipe (dupla/equipe) e lista os integrantes:
  - **maior de 18**: e-mail (convite);
  - **menor**: nome, nascimento, CPF e e-mail do responsável (autorização), ou escolhe um **dependente** seu
    (aí o próprio capitão é o responsável e a autorização é dada na hora, com aceite).
- Validações no back: tamanho da equipe dentro de `atletasMin/Max`, idade de cada integrante dentro da categoria
  (para convidado adulto, checada no aceite, quando a data de nascimento dele é conhecida), ninguém inscrito duas
  vezes na mesma categoria (por CPF), inscrições abertas no período.
- **Vaga**: reservada na criação (contagem atual do back). Categoria lotada ⇒ entra na lista de espera.
- Cada integrante tem situação `CONVIDADO | CONFIRMADO | AGUARDANDO_AUTORIZACAO | RECUSOU`. Convite e autorização usam
  token aleatório com hash no banco, válido até o prazo da inscrição, enviado por e-mail; as telas `/convite?token=` e
  `/autorizacao?token=` deixam de ser exemplos fixos. Convidado sem conta cria a conta pelo próprio convite e volta
  para aceitar. Capitão pode reenviar convite, trocar um integrante (como o `PATCH .../integrantes/:id` atual) e
  cancelar.
- Responsável autoriza informando nome e CPF e aceitando o termo; envia os documentos do menor na mesma tela (ficam
  como `DocumentoPessoa` do integrante menor) sem criar conta.
- Documentos exigidos = `ModalidadeDocumento` × cada integrante. Para tipos reaproveitáveis, um documento já
  `APROVADO` ou `EM_ANALISE` no perfil daquela pessoa conta automaticamente; os outros são enviados pela inscrição.
- Status da inscrição (calculado e gravado a cada mudança), no vocabulário do front: `aguardando_equipe` (há
  convite pendente) → `aguardando_autorizacao` (falta responsável) → `pendente_documentos` → `em_analise` →
  `confirmada`; e `lista_espera`, `recusada`, `cancelada`. Linha do tempo da inscrição vem de uma tabela de eventos
  (`InscricaoHistorico`) gravada a cada passo.
- **Prazo de 7 dias** a partir da criação (ou da promoção da lista de espera) para sair de
  `aguardando_equipe`/`aguardando_autorizacao`/`pendente_documentos`. Uma tarefa agendada (`@nestjs/schedule`, a cada
  15 min) cancela as vencidas com motivo "prazo esgotado", avisa por e-mail e promove a lista de espera.
  Documento **recusado** não reinicia o prazo, mas inscrição que já está `em_analise` não expira.
- **Documento recusado depois da análise** (decisão do builder check): o prazo de 7 dias para de contar quando a
  inscrição chega a `em_analise`. Se depois disso um documento é recusado (inclusive um reaproveitável que atinge
  várias inscrições), cada inscrição afetada volta a `pendente_documentos` com **novo prazo de 7 dias** para correção.
  Assim, uma recusa nunca cancela inscrições na hora.
- **Lista de espera** como no protótipo: a inscrição na fila já envia convites e autorizações, e os integrantes podem
  aceitar e mandar documentos enquanto esperam (o protótipo mostra dupla na fila com a parceira confirmada). Quando
  abre vaga, o primeiro da fila é avisado e o **capitão** tem **48 horas** para confirmar com um clique. Sem
  confirmação, a vaga passa ao próximo. Ao confirmar, o que estiver faltando ganha o prazo de 7 dias.
- **Identidade da pessoa = CPF** (decisão do builder check): CPF é obrigatório para todo integrante. O adulto informa
  ao aceitar (vem da conta), e o menor e o dependente informam no cadastro. A duplicidade na mesma categoria é checada
  por CPF. O menor sem conta é identificado pelo CPF, então o mesmo menor em duas inscrições reaproveita os
  `DocumentoPessoa` dele.
- E-mails (via `MailService` existente; falha de SMTP não derruba a operação, só registra): convite, autorização,
  confirmação, documento recusado, vaga liberada, prazo perto do fim (24 h antes), cancelamento.

### 5. Matrícula em turmas (etapa 4)

- Logado escolhe a turma e para quem: **para mim** ou **um dependente**. Idade checada contra a turma. Uma pessoa não
  se matricula duas vezes na mesma turma.
- Vagas e lista de espera com as mesmas regras do Festival (reuso do serviço de fila; 48 h para confirmar), prazo de
  7 dias para os documentos exigidos da turma. Sem convites nem autorização por link (o responsável é quem matricula).
- Aparece em "Minhas inscrições" junto com as do Festival; painel ganha a lista de matrículas por turma (tela nova,
  mesmo padrão da lista de inscrições).

### 6. Painel do Festival (etapa 5)

- Resumo (`/admin`), Inscrições, Documentos (análise com visualização do arquivo privado), Lista de espera,
  Categorias, Relatórios e Exportação ligados aos endpoints existentes, ajustados ao novo modelo, mais os que faltam:
  séries de inscrições por dia, por status, por faixa etária, por cidade e por gênero.
- Análise de documento do perfil: aprovar/recusar vale para todas as inscrições que usam aquele documento.
- Gestor de modalidade só vê o que coordena (filtro no serviço).
- Ao fim: `dados.ts` e `dados.test.ts` removidos, `/modalidades/*` antigos removidos do back.

### 7. Login único (etapa 6)

Decisão do Vinicius (07/12/2026): a organização não precisa mais digitar `/admin` para entrar.

- Uma tela só, `/entrar` (com a identidade da Secretaria, como todo o portal). A pessoa informa e-mail e senha.
- A conta de administração continua sendo criada pelo seed a partir do `.env` do back (`ADMIN_INITIAL_EMAIL`,
  `ADMIN_INITIAL_PASSWORD`, `ADMIN_INITIAL_NAME`); gestores de modalidade continuam sendo criados pelo admin.
- Back: um endpoint de login único (`POST /auth/login`) que procura o e-mail entre as contas da organização e as do
  cidadão e devolve o token e o tipo (`admin` ou `usuario`). Mesmas regras de hoje: mensagem genérica para e-mail ou
  senha errados (sem revelar qual tipo de conta existe), 403 de e-mail não confirmado só para cidadão e só com a senha
  certa, throttle. Um e-mail não pode existir nos dois tipos de conta (o cadastro de cidadão e a criação de gestor
  recusam e-mail já usado do outro lado, com a mesma mensagem genérica).
- Front: a ação de entrar grava o cookie certo (`sessao` ou `sessao_admin`) e manda a organização para o painel e o
  cidadão para `?volta=` ou `/minha-conta`. Some a tela `/admin/login` (passa a redirecionar para `/entrar`) e some
  o link "Acesse a área administrativa". Sessão vencida no painel volta para `/entrar`.
- As rotas do painel continuam em `/admin/...` depois de logado (só não é mais por onde se entra).
- Testes: login do admin pela tela única leva ao painel; cidadão continua indo para a conta; e-mail inexistente e
  senha errada dão a mesma mensagem nos dois tipos; `/admin/login` redireciona.

### Arquivos

- **Privados** (documentos): continuam em `PRIVATE_STORAGE_PATH`, servidos só por endpoint autenticado que confere o
  dono (ou admin). O front baixa por um Route Handler (`/arquivos/documentos/[id]`) que repassa o cookie, para o
  navegador não precisar do token.
- **Públicos** (fotos de capa, imagens de eventos, projetos e notícias, logos): `PUBLIC_STORAGE_PATH`, servidos pelo
  Nest em `/api/publico/arquivos/*` (em produção, pelo nginx). Upload só por admin, validado pelo conteúdo do arquivo
  (JPEG, PNG, WebP), tamanho máximo e redimensionado no back. `next.config` libera apenas `PUBLIC_FILES_URL` em
  `images.remotePatterns`; as fotos do picsum saem.

## Testes

- Back: Jest com Prisma mockado, como hoje, para cada serviço novo (regras de vaga, prazo, convite, autorização,
  ownership e IDOR têm teste próprio).
- Front: Vitest para `src/lib` (as funções de `lib/api` com `fetch` mockado).
- E2E: o Playwright passa a subir o back com um MySQL de teste (docker-compose) e o `seed:exemplo`, além do `next start`.
  Fluxos novos cobertos: cadastro → confirmação → login; inscrição de dupla com convite aceito; matrícula de
  dependente; login no painel e aprovação de documento. Axe continua.

## Restrições

- Next 16 com mudanças incompatíveis: ler `node_modules/next/dist/docs/` antes de usar `proxy.ts`, Server Actions,
  `'use cache'`, `cacheTag`, `updateTag`.
- Mensagens, nomes e docs em pt-BR. Migrations versionadas. Nada de segredo no código.
- Validação de toda entrada no back; nenhuma URL externa montada com dado do usuário (o Instagram já é limitado a
  instagram.com em `redes.ts`, regra repetida no back).

## Deixado para quem implementar

- Nomes exatos de endpoints e DTOs além dos listados, formato das respostas paginadas, `cacheLife` de cada assunto.
- Detalhes de layout das telas novas do painel (eventos, projetos/turmas, notícias, matrículas), seguindo os
  componentes existentes.
- Como os e-mails ficam escritos (pt-BR, curtos, com o link).
