# Inscrição no Festival (etapa 3): plano de implementação

> **Para quem executa:** execução inline (superpowers:executing-plans), tarefa por tarefa, sem subagentes
> (decisão do Vinicius por custo). Passos com checkbox (`- [ ]`).

**Objetivo:** a inscrição no Festival passa a ser real: o responsável inscreve a si, uma dupla ou uma equipe; adultos
são convidados por e-mail e aceitam com a própria conta; menores são autorizados pelo responsável por link; documentos
vêm do perfil ou são enviados pela inscrição; prazo de 7 dias; lista de espera com 48 h para confirmar.

**Arquitetura:** o modelo antigo de inscrição do back (herdado do parceiro: integrante com endereço e telefone,
`DocumentoInscricao` com enum fixo, status `PENDENTE_ANALISE`/`PENDENTE_CORRECAO`) é substituído pelo do design. As
regras de status, prazo e documentos exigidos ficam em funções puras (`inscricao-regras.ts`) testadas à parte; os
serviços só leem, chamam as regras e gravam. Todo arquivo enviado vira `DocumentoPessoa` (o perfil é a única fonte de
documentos; os não reaproveitáveis ficam presos à inscrição pelo campo `escopo`). O front troca os protótipos
(`FormularioInscricao`, `RespostaConvite`, `AutorizacaoResponsavel`, Minha conta › inscrições) por telas com dados da
API, mantendo o visual.

**Stack:** NestJS 11 + Prisma 6/MySQL, `@nestjs/schedule` (novo), Next 16 (Server Actions, `useActionState`), Vitest,
Jest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-dados-reais-design.md`, seção "4. Inscrição no Festival (etapa 3)".

## Restrições globais

- Branch `feat/inscricao-festival`, criada de `feat/foto-no-evento` (etapa 2 ainda sem merge na `main`).
- pt-BR em código, mensagens e docs. Sem menção a Claude/IA em commits. Sem push/merge sem pedido.
- Ownership no serviço do back: só o responsável da inscrição (o `userId` dela) vê e altera a inscrição inteira; um
  integrante com conta vê a inscrição em que confirmou e envia os próprios documentos; convite e autorização valem só
  pelo token. Todo id de rota é UUID validado (`ParseUUIDPipe`).
- Tokens de convite e autorização: 32 bytes aleatórios, só o SHA-256 no banco, válidos até o prazo da inscrição.
- Prazo: 7 dias. Fila: 48 h para o responsável confirmar a vaga. Aviso 24 h antes do fim do prazo. Tarefa a cada
  15 min.
- Falha de SMTP não derruba nenhuma operação (registra no log).
- Sem preço/pagamento. Sem QR code (o bloco "QR code de check-in" do detalhe sai).
- `pnpm build && pnpm test && pnpm lint` verdes ao fim de cada tarefa que toca código; `npm audit` ao adicionar
  `@nestjs/schedule`.

## Decisões (rulings) já tomadas neste plano

1. **Base da branch:** `feat/foto-no-evento` (contém a etapa 2). Custo se errado: rebase depois do merge.
2. **Campos do protótipo fora do design** (camiseta, contato de emergência, parentesco do responsável, aceite de
   imagem): ficam. Camiseta é por integrante (cada um informa no aceite/autorização); contato de emergência e aceites
   são da inscrição. Custo: colunas a mais, removíveis.
3. **Documentos no assistente:** o assistente de inscrição mostra o que cada um precisa e o que já está no perfil, mas
   os arquivos são enviados **depois de criada a inscrição**, na página dela (o limite de corpo das Server Actions é
   11 MB e uma equipe passaria disso). O protótipo já dizia "se preferir, envie depois".
4. **Uma tabela de documentos:** `DocumentoInscricao` e o enum `DocumentoTipo` saem. `DocumentoPessoa` ganha
   `escopo` (`"PERFIL"` ou o id da inscrição, para tipos não reaproveitáveis) e o dono "menor sem conta"
   (`donoChave = "C:<cpf>"`, coluna `cpfAvulso`). Unique passa a ser `(donoChave, tipoId, escopo)`.
5. **Módulo antigo `documentos`** (upload por inscrição, termo do menor em PDF, análise do admin sobre
   `DocumentoInscricao`) é removido. A análise de documentos do painel é refeita na etapa 5 sobre `DocumentoPessoa`;
   aqui fica só a função de regra "documento recusado volta a inscrição para `PENDENTE_DOCUMENTOS` com novo prazo"
   (testada), que a etapa 5 chama.
6. **Painel (`admin-inscricoes`, exportação, resumo):** só adaptado para compilar e manter as rotas com o novo modelo
   (status novos, integrante sem endereço). As telas do painel continuam no `dados.ts` até a etapa 5.
7. **Convite exige a conta do e-mail convidado:** aceitar pede login com o mesmo e-mail que recebeu o convite (sem
   isso, qualquer um com o link entraria na equipe de outra pessoa). Mensagem clara quando o e-mail é outro.
8. **Responsável maior de 18:** só conta com 18+ cria inscrição; menor com conta própria é inscrito pelo responsável
   como dependente (decisão do design: "logado, maior de 18").

## Revisão: onde mais pode quebrar

1. Duas inscrições simultâneas na última vaga: a contagem e a criação ficam na mesma transação `Serializable` (como o
   back já faz), a segunda vai para a fila.
2. Convite aceito depois do prazo, ou de inscrição cancelada: token recusado com mensagem, não 500.
3. A mesma pessoa (CPF) em duas inscrições ativas da mesma categoria, inclusive quando o CPF só aparece no aceite.
4. Documento reaproveitável recusado afetando várias inscrições `EM_ANALISE`: todas voltam com novo prazo, nenhuma é
   cancelada.
5. Tarefa agendada rodando duas vezes ao mesmo tempo (dois processos PM2): a expiração é um `updateMany` condicionado
   ao status e ao prazo, então a segunda execução não faz nada.

---

## Modelo (Tarefa 1)

```prisma
enum InscricaoStatus { AGUARDANDO_EQUIPE AGUARDANDO_AUTORIZACAO PENDENTE_DOCUMENTOS EM_ANALISE CONFIRMADA LISTA_ESPERA RECUSADA CANCELADA }
enum IntegranteSituacao { CONVIDADO CONFIRMADO AGUARDANDO_AUTORIZACAO RECUSOU }

model Inscricao {            // muda
  id, protocolo, userId, categoriaId, representanteNaEquipe, nomeEquipe?, status,
  prazoEm DateTime?          // fim dos 7 dias; null quando EM_ANALISE/CONFIRMADA/fila/cancelada
  filaConfirmarAte DateTime? // 48 h depois de a vaga abrir para quem está na fila
  avisoPrazoEnviadoEm DateTime?
  emergenciaNome String?, emergenciaTelefone String?, aceiteImagem Boolean
  motivoCancelamento?, canceladaEm?, presencaDia, createdAt, updatedAt
  // saem: representanteCpf, representanteTelefone, aceiteTermosLgpd (o aceite do termo é obrigatório no DTO)
}
model IntegranteInscricao {  // muda
  id, inscricaoId, ordem, situacao IntegranteSituacao, ehResponsavel Boolean
  userId String?             // adulto que aceitou (ou o responsável que compete)
  dependenteId String?       // dependente do responsável
  emailConvite String?       // adulto convidado
  nomeCompleto String?, cpf String? (Char 11), dataNascimento DateTime?, camiseta String?
  responsavelEmail String?, responsavelNome String?, responsavelCpf String?, responsavelParentesco String?
  tokenHash String? @unique, tokenExpiraEm DateTime?   // convite ou autorização
  autorizadoEm DateTime?, respondidoEm DateTime?
  @@unique([inscricaoId, ordem]) @@unique([inscricaoId, cpf]) @@index([cpf]) @@index([userId])
}
model InscricaoHistorico { id, inscricaoId, tipo String(40), descricao String(300), createdAt }
model DocumentoPessoa { + escopo String(50) @default("PERFIL"), + cpfAvulso String? ; unique (donoChave, tipoId, escopo) }
// sai: model DocumentoInscricao, enum DocumentoTipo, enum DocumentoStatus
```

Contrato novo em `packages/shared-types/src/inscricoes.ts`:

```ts
export type StatusInscricao = "aguardando_equipe" | "aguardando_autorizacao" | "pendente_documentos" | "em_analise"
  | "confirmada" | "lista_espera" | "recusada" | "cancelada";
export type SituacaoIntegrante = "confirmado" | "convite_enviado" | "falta_autorizacao" | "recusou";
export interface IntegranteResumo { id: string; nome: string; email?: string; situacao: SituacaoIntegrante;
  responsavel: boolean; menor: boolean; documentos: DocumentoExigido[] }
export interface DocumentoExigido { tipoSlug: string; tipo: string; reaproveitavel: boolean;
  status: "aprovado" | "em_analise" | "recusado" | "pendente"; motivo?: string; documentoId?: string }
export interface InscricaoResumo { id: string; protocolo: string; eventoSlug: string; modalidadeSlug: string;
  modalidade: string; categoriaId: string; categoria: string; status: StatusInscricao; criadaEm: string;
  prazoEm?: string; filaConfirmarAte?: string; posicaoEspera?: number; equipe?: string; souResponsavel: boolean }
export interface InscricaoDetalhe extends InscricaoResumo { integrantes: IntegranteResumo[];
  linhaDoTempo: { data: string; titulo: string; descricao?: string }[] }
export interface ConviteResumo { equipe?: string; responsavel: string; prova: string; data: string; local: string;
  confirmados: number; total: number; emailConvidado: string }
export interface AutorizacaoResumo { atleta: string; idade: number; prova: string; equipe?: string; data: string;
  local: string; documentos: DocumentoExigido[] }
```

## Tarefa 1: modelo novo, limpeza do antigo e back compilando

**Arquivos:** `apps/backend/prisma/schema.prisma`, migration nova `…_inscricao_convites`, remover
`apps/backend/src/documentos/` e `common/utils/documentos-obrigatorios.util.ts`, adaptar
`common/constants/inscricao-vagas.constants.ts`, `inscricoes/*` (o serviço do cidadão fica reduzido às rotas que a
Tarefa 3+ reescreve), `modalidades.service.ts`, `eventos.mapper.ts`, `documentos-pessoa.service.ts` (lista só
`escopo = "PERFIL"`), `seed-exemplo.ts`, `packages/shared-types/src/inscricoes.ts`.

- [ ] `STATUS_QUE_OCUPAM_VAGA` = todos menos `LISTA_ESPERA`, `RECUSADA`, `CANCELADA`. Teste do mapper/serviço de
  modalidades com os status novos (vagas e fila contam certo).
- [ ] Migration (sem produção: recria as tabelas de inscrição). `prisma migrate dev`, `pnpm --filter
  festival-verao-back test` e `build` verdes. Commit `refactor(back): modelo de inscrição com convite, autorização e
  histórico`.

## Tarefa 2: regras puras

**Arquivo:** `apps/backend/src/inscricoes/inscricao-regras.ts` (+ `.spec.ts`).

- `idadeEm(nascimento: Date, referencia: Date): number`; idade de referência = 31/12 do ano do evento (regra atual do
  back em `resolverAnoReferencia`, mantida).
- `cabeNaCategoria(idade, categoria): string | null` (mensagem ou null).
- `documentosExigidos(tipos, integrante, docsDaPessoa, inscricaoId): DocumentoExigido[]` — reaproveitável conta se
  há `DocumentoPessoa` do dono com escopo PERFIL em `APROVADO`/`EM_ANALISE`; não reaproveitável só com escopo = a
  inscrição; `RECUSADO` aparece como recusado.
- `calcularStatus({ atual, integrantes, exigidos, categoriaLotadaNaCriacao }): InscricaoStatus` — ordem: cancelada/
  recusada/lista_espera ficam; algum `CONVIDADO` ⇒ `AGUARDANDO_EQUIPE`; algum `AGUARDANDO_AUTORIZACAO` ⇒
  `AGUARDANDO_AUTORIZACAO`; algum exigido pendente/recusado ⇒ `PENDENTE_DOCUMENTOS`; todos aprovados ⇒ `CONFIRMADA`;
  senão `EM_ANALISE`. Integrante `RECUSOU` não conta (o responsável troca).
- `novoPrazo(agora): Date` (+7 dias) e `prazoAposMudanca(anterior, novoStatus, prazoAtual, agora)` — vai a null ao
  entrar em `EM_ANALISE`/`CONFIRMADA`; volta de `EM_ANALISE` para `PENDENTE_DOCUMENTOS` ganha prazo novo; fora disso
  mantém.
- Testes: um por ramo de `calcularStatus`, limites de idade (17/18, idade máxima nula), reaproveitável vs. não,
  recusado após análise ganha prazo novo, em análise não expira.

## Tarefa 3: criar inscrição

**Arquivos:** `inscricoes/dtos/criar-inscricao.dto.ts` (substitui `create-inscricao.dto.ts`), `inscricoes.service.ts`,
`inscricoes.controller.ts`, `inscricao-historico.ts` (helper `registrar(tx, inscricaoId, tipo, descricao)`).

DTO: `categoriaId` (UUID), `responsavelCompete` (bool), `nomeEquipe?`, `camiseta?`, `emergenciaNome?`,
`emergenciaTelefone?`, `aceiteRegulamento` e `aceiteTermo` (`@Equals(true)`), `aceiteImagem`, `integrantes[]` com
`tipo: "convite" | "menor" | "dependente"` e os campos de cada um (`email`; `nome, nascimento, cpf, responsavelEmail`;
`dependenteId`).

- [ ] Testes (Prisma mockado) antes: recusa responsável menor de 18; recusa total fora de `atletasMin/Max`
  (responsável conta só se compete); recusa idade fora da categoria (responsável, menor, dependente); recusa dependente
  de outra conta (404); recusa CPF já ativo na categoria; recusa inscrições fechadas; categoria lotada ⇒
  `LISTA_ESPERA` com `posicaoEspera`; convite gera token (hash no banco) e e-mail; menor gera autorização para o e-mail
  do responsável; dependente entra `CONFIRMADO` (autorização dada pelo próprio responsável, `autorizadoEm` = agora);
  histórico "criada"; prazo = +7 dias.
- [ ] Implementar `criar(usuarioId, dto)` em transação `Serializable`. Commit `feat(back): inscrição com convite,
  autorização e dependente`.

## Tarefa 4: convite e autorização (rotas por token)

**Arquivos:** `inscricoes/convites.controller.ts`, `convites.service.ts` (+ specs), DTOs.

- `GET /convites/:token` (público) ⇒ `ConviteResumo`; `POST /convites/:token/aceitar` (JWT do cidadão; corpo
  `camiseta?`) — e-mail da conta = `emailConvite` (senão 403 "Este convite foi enviado para outro e-mail."); grava
  `userId`, nome, CPF, nascimento da conta; checa idade e CPF duplicado na categoria; recalcula status; histórico;
  e-mail ao responsável. `POST /convites/:token/recusar` (público) ⇒ `RECUSOU`, avisa o responsável.
- `GET /autorizacoes/:token` ⇒ `AutorizacaoResumo`; `POST /autorizacoes/:token` (multipart, público, throttle) —
  `nome`, `cpf`, `parentesco`, `camiseta?`, quatro declarações `@Equals(true)`, arquivos opcionais por `tipoSlug`
  (gravados como `DocumentoPessoa` do menor, dono `C:<cpf>`); integrante vira `CONFIRMADO`, `autorizadoEm`.
- Token inválido, vencido, já usado ou de inscrição cancelada ⇒ 404/410 com mensagem em pt-BR.
- [ ] Testes: cada caso acima, inclusive e-mail diferente, convite de inscrição cancelada, CPF duplicado no aceite.
  Commit `feat(back): aceite de convite e autorização do responsável por link`.

## Tarefa 5: minhas inscrições, documentos e ações do responsável

**Arquivos:** `inscricoes.service.ts`/controller, `documentos-pessoa.service.ts` (reuso de gravação de arquivo).

- `GET /inscricoes/minhas` ⇒ `InscricaoResumo[]` (como responsável ou integrante confirmado com conta);
  `GET /inscricoes/minhas/:id` ⇒ `InscricaoDetalhe` (404 para quem não participa; integrante não vê e-mail dos outros).
- `PUT /inscricoes/:id/integrantes/:integranteId/documentos/:tipoSlug` (multipart `arquivo`): responsável envia de
  qualquer integrante; integrante com conta envia só o próprio. Reaproveitável grava no perfil do dono (`U:`/`D:`/
  `C:`), não reaproveitável com `escopo` = inscrição. Recalcula status de **todas** as inscrições ativas daquele dono.
- `POST /inscricoes/:id/integrantes/:integranteId/reenviar` (novo token, novo e-mail), `PATCH
  /inscricoes/:id/integrantes/:integranteId` (troca: mesmo corpo de um item de `integrantes`), `POST
  /inscricoes/:id/cancelar` (libera vaga e promove a fila), `POST /inscricoes/:id/confirmar-vaga` (fila: dentro de
  `filaConfirmarAte`).
- [ ] Testes de ownership (IDOR) para cada rota, recálculo em várias inscrições, troca recusada para quem confirmou.
  Commit `feat(back): acompanhar inscrição, enviar documentos e ações do responsável`.

## Tarefa 6: fila, prazo e tarefa agendada

**Arquivos:** `fila-espera.service.ts` (reescrito), `prazos.service.ts` (+ specs), `app.module.ts`
(`ScheduleModule.forRoot()`), `package.json` (`@nestjs/schedule`).

- Vaga aberta (cancelamento, expiração, aumento de vagas no painel — `admin/categorias` já chama a fila) ⇒ primeiro da
  fila recebe `filaConfirmarAte = agora + 48h` e e-mail. `confirmarVaga` ⇒ sai da fila, status recalculado, prazo 7
  dias. 48 h sem confirmar ⇒ volta para o fim? **Não:** é cancelada com motivo "não confirmou a vaga" e a vez passa ao
  próximo (design: "a vaga passa ao próximo").
- `@Cron('*/15 * * * *') verificar()`: cancela vencidas (`updateMany` condicionado a status e `prazoEm < agora`),
  avisa 24 h antes (uma vez, `avisoPrazoEnviadoEm`), vence confirmações de fila, promove.
- `aoRecusarDocumento(documentoId)` (para a etapa 5): inscrições ativas que usam o documento voltam para
  `PENDENTE_DOCUMENTOS` com prazo novo; e-mail.
- [ ] Testes: expira só o vencido, em análise não expira, aviso único, fila 48 h, recusa não cancela. `npm audit`.
  Commit `feat(back): prazo de 7 dias, aviso e lista de espera com 48 horas`.

## Tarefa 7: e-mails

`mail.service.ts`: `enviarConvite`, `enviarAutorizacao`, `avisarResponsavel` (aceitou/recusou/autorizou),
`enviarVagaLiberada`, `enviarPrazoAcabando`, `enviarCancelamento`, `enviarDocumentoRecusado`. Texto curto em pt-BR
com o link (`FRONTEND_URL` + `/convite?token=`, `/autorizacao?token=`, `/minha-conta/inscricoes/:id`). Testes de que
falha de SMTP não propaga. (Feita junto das Tarefas 3–6; esta tarefa fecha o que faltar e o spec.) Commit
`feat(back): e-mails da inscrição`.

## Tarefa 8: front — API e assistente de inscrição

**Arquivos:** `src/lib/api/inscricoes.ts` (+ test), `app/(site)/inscricao/[slug]/[categoria]/acoes.ts`,
`components/site/FormularioInscricao.tsx`, página da inscrição.

- Página exige login (`exigirUsuario`, volta para a inscrição) e passa conta, dependentes, documentos do perfil e
  requisitos da modalidade.
- Assistente: "Você" (dados da conta só leitura, camiseta, emergência, **"vou competir" / "sou só o responsável"**) →
  "Dupla/Equipe" (quando não individual: nome da equipe; cada vaga escolhe *convidar adulto por e-mail*, *menor de
  idade* ou *um dependente meu*) → "Documentos" (o que cada um precisa e o que já está no perfil; envio depois) →
  "Termo" → "Revisão". Individual com "sou só o responsável" mostra só a escolha de dependente/menor.
- Sai o "Simular atleta menor" e o "Protótipo: nada é gravado". Envio por Server Action; erro da API no formulário;
  sucesso mostra protocolo real e próximos passos e leva à página da inscrição.
- [ ] Vitest de `lib/api/inscricoes.ts` e da montagem do corpo. Commit `feat(front): inscrição real no Festival`.

## Tarefa 9: front — convite e autorização

`app/(acesso)/convite/page.tsx` e `autorizacao/page.tsx` leem `?token=`; token inválido ⇒ tela "convite não
encontrado ou vencido". Convite sem login ⇒ botões "Entrar" / "Criar conta" com `volta=/convite?token=…` (conferir
`destino.ts` aceita); logado com outro e-mail ⇒ aviso e "sair e entrar com outra conta". `RespostaConvite` e
`AutorizacaoResponsavel` viram formulários de Server Action (autorização com upload dos documentos do menor e campos
nome/CPF/parentesco). Sai "Baixar comprovante". Commit `feat(front): convite e autorização por link`.

## Tarefa 10: front — Minha conta

Visão geral, `inscricoes` e `inscricoes/[id]` leem a API. Detalhe: linha do tempo do histórico, integrantes com
situação, documentos por integrante com envio (Route Handler/Server Action multipart, um arquivo por vez), ações do
responsável (reenviar convite, trocar integrante, cancelar com confirmação, confirmar vaga da fila com prazo). Sai o QR
fictício. `lib/dados.ts` perde `participante`, `minhasInscricoes`, `meusDocumentos`, `inscricaoPorId`,
`documentosDaInscricao` se nada mais usar. Commit `feat(front): minhas inscrições com dados reais`.

## Tarefa 11: e2e, seed e docs

- `seed-exemplo.ts`: segunda conta (para aceitar convite) e categorias de dupla com vaga e uma lotada.
- Playwright (computador; grava e desfaz cancelando): dupla com convite aceito pela outra conta; menor autorizado pelo
  link (o token vem de rota de teste? **Não:** o e2e lê o token gerando um novo pelo `seed`? — decisão: em
  `NODE_ENV=test` o back grava o último link enviado em `PRIVATE_STORAGE_PATH/e2e-ultimo-email.json`, lido só pelo
  e2e); categoria lotada entra na fila; axe nas telas novas.
- `CLAUDE.md` (endpoints, rotas, telas que saíram do `dados.ts`), `docs/roadmap.md`, `docs/operacao.md` (prazo, fila,
  e-mails sem SMTP). Commit `docs: etapa 3 (inscrição no Festival)`.

## Fim

`pnpm build && pnpm test && pnpm lint` na raiz, e2e completo, `npm audit`, auto-revisão do branch (sem subagente),
relatório com rulings e pendências.
