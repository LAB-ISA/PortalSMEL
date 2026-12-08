# Roadmap

## Feito

- Back-end (NestJS + Prisma + MySQL): cadastro e login do representante, recuperação de senha por e-mail, modalidades,
  inscrições com controle automático de vagas, lista de espera, substituição de integrante, cancelamento e
  documentos obrigatórios.
- Front-end: protótipo visual completo do site do participante e do painel da organização, com dados fictícios.
- Monorepo (pnpm + Turborepo) juntando front e back, com Prisma em `apps/backend/prisma`.
- Portal da Secretaria de Esporte e Lazer, fase 1 (redesign do front, ainda com dados de exemplo): identidade da
  Prefeitura, home mista (destaque, inscrições abertas, notícias e atalhos), eventos com o Festival dentro (mantendo a
  identidade própria), projetos e escolinhas, notícias, calendário e resultados. Rotas antigas `/modalidades/...`
  redirecionam para `/eventos/festival-de-verao-2027/...`. Testes do front com Vitest.
  Design: `docs/superpowers/specs/2026-12-03-portal-esporte-lazer-design.md`.
- Dados reais, etapa 1 (`feat/conta-real`): o front fala com a API (sessão em cookie httpOnly, proxy das áreas
  logadas). Login, cadastro com confirmação de e-mail, recuperação de senha, Minha conta com dados reais, dependentes
  no perfil do responsável, documentos do perfil reaproveitáveis (envio e consulta) e login real do painel. Testes de
  tela rodam com a API de verdade (banco `festival_verao_e2e`). Design:
  `docs/superpowers/specs/2026-12-07-dados-reais-design.md`.
- Dados reais, etapa 2 (`feat/conteudo-publico`): eventos, modalidades, categorias, projetos e turmas, notícias,
  resultados, fotos de capa e Instagram vêm da API (site sem busca no build: `connection()` + cache com tags). Eventos
  e projetos nascem no código (`apps/backend/prisma/conteudo/`, passo a passo em `docs/operacao.md`); o painel edita
  os dados deles, cria modalidades e categorias (sem mexer na aparência), lança resultados (mesma validação no back e
  no front), troca fotos e cuida das notícias e do Instagram. Ficaram para depois: `GET /calendario` (o calendário é
  montado de `GET /eventos`, que já traz as modalidades com a data), o `exigeModelo` de `TipoDocumento` (só a
  inscrição usa, etapa 3) e os documentos exigidos da turma (só a matrícula usa, etapa 4).

- Dados reais, etapa 3 (`feat/inscricao-festival`): inscrição de verdade no Festival. Quem se inscreve compete ou só
  cuida da inscrição (de um filho, por exemplo). Dupla e equipe ganham um **link da equipe**, como num plano família:
  quem abre cria a conta ali mesmo (ou entra com a que tem) e já cai na equipe; o responsável copia, compartilha ou
  troca o link. Dependentes e menores sem conta entram pelo responsável; o responsável legal de cada menor autoriza
  por um link enviado por e-mail (e pode já mandar os documentos). Prazo de 7 dias para completar (aviso 24 h antes;
  vencido, cancela e a vaga vai para a fila); fila com 48 h para confirmar a vaga que abriu; tarefa a cada 15 min.
  Documentos por integrante na página da inscrição. Minha conta mostra as inscrições reais. Plano:
  `docs/superpowers/plans/2026-12-08-inscricao-festival.md`.

- Dados reais, etapa 4 (`feat/matricula-turmas`): matrícula em turma de projeto ou escolinha, para si ou para um
  dependente. Idade checada contra a turma, ninguém duas vezes na mesma turma, vaga ou lista de espera (48 h para
  confirmar), prazo de 7 dias para os documentos que a turma pede. Aparece em Minha conta › Inscrições; o painel tem
  a lista de matrículas por projeto e turma. A Visão geral do Festival no painel deixou de usar dados fictícios.
  Plano: `docs/superpowers/plans/2026-12-08-matricula-turmas.md`.
- Dados reais, etapa 5 (`feat/painel-festival`): painel do Festival 100% conectado à API real (visão geral, inscrições
  com atletas/prazos/presença/cancelamento invalidando tokens e avisando por e-mail, mesa avaliadora de documentos por
  evento e global em `/admin/documentos` recalculando inscrições e matrículas (avaliação e recálculo numa transação só, com
  `InscricoesService.recalcularDoDono` e `MatriculasService.recalcularDoDono`; e-mails depois, via `PrazosService.avisarRecusa`), lista de espera com convocação manual e
  painel de confirmações 48 h, relatórios por integrantes e exportação CSV por atleta). Removidos `src/lib/dados.ts`,
  `picsum.photos` e o controller público legado `/api/modalidades`.
- Dados reais, etapa 6 (`feat/login-unico`): login único em `/entrar` para cidadão e organização (`POST /api/auth/login`
  com tempo constante e unicidade cruzada de e-mail); `/admin/login` redireciona para `/entrar` e o link antigo saiu.

## Próximos passos

Portal (melhorias futuras):

- Fase 2: inscrição em eventos e matrícula em turmas nas novas rotas.
- Fase 3: Minhas inscrições com a situação de cada documento (Meus documentos reaproveitados e dependentes no perfil
  do responsável já existem).
- Fase 4: painel admin para eventos, projetos e turmas, notícias e resultados.

Geral:

- Integrar o front com a API: trocar `apps/frontend/src/lib/dados.ts` por chamadas à API e mover para
  `packages/shared-types` os tipos de `apps/frontend/src/lib/tipos.ts` que os dois lados usam.
- Rotas do painel administrativo no back-end (análise de documentos, relatórios). O login de admin já está ligado.
- Testes no front-end: Vitest cobre `src/lib`; Playwright + axe cobrem os fluxos principais e a acessibilidade
  (`pnpm --filter frontend test:e2e`). Falta rodar no CI.
- Fotos do site: a página `/admin/fotos` já valida e mostra a prévia; falta a API de upload no back e trocar as fotos
  fictícias (picsum) pelas reais da Secretaria.
- ESLint no back-end.
- Trazer a branch `fix/conformidade-regras-globais` do repositório antigo do back (lockout progressivo no login e
  isolamento de falhas de SMTP), que não estava na `main` na migração.
