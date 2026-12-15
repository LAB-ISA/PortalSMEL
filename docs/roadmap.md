# Roadmap

## Feito

- Back-end (NestJS + Prisma + MySQL): cadastro e login do representante, recuperação de senha por e-mail, modalidades,
  inscrições com controle automático de vagas, lista de espera, substituição de integrante, cancelamento e
  documentos obrigatórios.
- Front-end: protótipo visual completo do site do participante e do painel da organização, com dados fictícios.
- Monorepo (pnpm + Turborepo) juntando front e back, com Prisma em `apps/api/prisma`.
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
  e projetos nascem no código (`apps/api/prisma/conteudo/`, passo a passo em `docs/operacao.md`); o painel edita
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
- Plano de melhorias (`docs/plano-melhorias.md`), fases 0 a 2: inscrição no balcão, check-in com QR e súmula, aviso
  em massa e lembrete da prova, gestores de modalidade pela tela, "O que fazer hoje", "Qual categoria é a minha?",
  pendências na Minha conta, comprovante, prévia ao compartilhar, documento pela câmera, IP real no limite de
  tentativas, mesa de documentos com atalhos e filtro, matrículas e turmas no painel, histórico de ações, categorias em
  lote, planilha do evento inteiro e busca no site. Da fase 3, o relatório para prestação de contas.
- CI no GitHub (`.github/workflows/ci.yml`): auditoria, lint, build, testes e os testes de tela (Playwright com MySQL).
- Plano de melhorias, fase 3 (PRs #58, #59 e #60): privacidade e LGPD (política em `/privacidade`, exclusão da conta
  pela própria pessoa e prazo para apagar documentos sem uso), monitoramento (alerta por e-mail em erro 500, `/api/health`
  testando o banco e scripts de verificação e de teste do backup em `infra/monitoramento/`) e avisos por WhatsApp por
  botão (link com a mensagem pronta, sem API paga). Detalhes em `docs/operacao.md`.
- Central de notificações com sino no cabeçalho e Minha conta simplificada (PR #65).
- ESLint também no back-end (`apps/api/eslint.config.mjs`), rodando no CI junto com o do front.

- Análise de segurança (`fix/seguranca`): a API não sobe sem segredo JWT válido, API e Next só em `127.0.0.1`, cópia
  externa do backup cifrada com `age`, "sair de todos os aparelhos" (cidadão e painel), CSP completa, `SITE_URL`
  obrigatório em produção, nginx endurecido e antivírus ClamAV nos documentos enviados.

- Código por e-mail no login do painel (segundo fator; aparelho lembrado por 30 dias).
- Atendimento e melhorias depois da prova (`feat/atendimento-e-melhorias`): tela **Atendimento** no painel (achar
  a pessoa, reenviar a confirmação do e-mail, desbloquear o login e excluir a conta a pedido), cor e ícone da
  modalidade escolhidos no painel, certificado de participação e pesquisa de satisfação para quem teve presença no
  check-in (resumo na aba Satisfação do evento), a API de dev reinicia quando o `.env` muda e o `.env.example` da API
  completo. Detalhes em `docs/operacao.md`.
- E-mails com a identidade da Secretaria (marca, título, botão, rodapé com a LAB-ISA) e respostas para o e-mail da
  Secretaria (`SMTP_REPLY_TO`) (PRs #88 e #89).
- Histórico do atleta (`feat/historico-atleta`): aba Meu histórico na Minha conta (participações por ano, presença,
  colocação e certificado, filtro por dependente) e a colocação ligada à inscrição ao salvar o resultado. Design:
  `docs/superpowers/specs/2026-12-14-historico-atleta-design.md`.
- Galeria de fotos por evento (`feat/galeria-fotos`): seção Fotos nas páginas dos eventos (inclusive o Festival), página
  `/eventos/[evento]/fotos` com filtro por modalidade e visor em tela cheia, fotos de cada modalidade nos resultados,
  aba Fotos no painel (envio em lote, legenda, modalidade, remover) e o link do álbum completo. Até 200 fotos por
  evento. Design: `docs/superpowers/specs/2026-12-14-galeria-fotos-design.md`.
- Revisão completa de segurança (`fix/seguranca-revisao`, PR #96): "Sair" revoga o token na hora (lista de tokens
  revogados), bloqueio de login por conta e por IP, regra única de senha forte no cadastro, na troca e na redefinição,
  CPF mascarado no painel, links dos avisos do gestor só de endereços confiáveis e CSP sem atributos de evento no HTML.
  Decisões em `docs/adr/` (ADR-0001 a ADR-0003).
- Abertura com hora marcada (`feat/abertura-hora-marcada`): data e hora de abertura e fechamento das inscrições do
  evento inteiro em Dados do evento; o site mostra "Abre em…" e libera o botão sozinho na hora; a API recusa antes.
  Design: `docs/superpowers/specs/2026-12-15-preparacao-festival-design.md` (parte 2, status do dia, ainda a fazer).
- Teste de carga da abertura (`chore/teste-carga-abertura`, `pnpm carga:abertura`): achou vaga a mais quando muita gente
  pede ao mesmo tempo; transações em READ COMMITTED (`fix/vagas-na-abertura`, ADR-0004). 300 pessoas para 20 vagas:
  20 com vaga, 280 na fila, respostas em 1,4 s.
- Pendências pequenas (`chore/pendencias-pequenas`): senha provisória nova do gestor também libera os IPs bloqueados,
  renomear evento ou modalidade atualiza a galeria na hora, foto grande demais na galeria avisa em português antes de
  enviar (limite de 5 MB em `TAMANHO_MAX_FOTO_GALERIA`), "Ver todas" só aparece quando há mais fotos do que as
  mostradas, teste de tela da abertura do Festival sem falha aleatória e o planejamento do projeto em
  `docs/planejamento/`.

## Próximos passos

Para colocar no ar (tarefas no servidor e com a Prefeitura, passo a passo em `infra/README.md`):

- E-mail institucional (SMTP) com SPF, DKIM e DMARC no domínio da Prefeitura. Sem ele ninguém confirma a conta.
- Domínio com HTTPS, firewall, segredos de produção, cron do backup e dos alertas, ClamAV e o par de chaves `age` do
  backup (a privada guardada fora do servidor).
- Revisão jurídica da política de privacidade, com o contato do encarregado de dados.

Funcionalidades que podem vir depois:

- Correção de CPF e de data de nascimento pelo Atendimento (hoje por chamado à administração do site).
- E-mail depois da prova convidando para a pesquisa de satisfação (hoje ela aparece só no detalhe da inscrição).
- Avisos automáticos por WhatsApp pela API oficial (tem custo por mensagem; hoje é por botão).
