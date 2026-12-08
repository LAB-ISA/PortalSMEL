# Matrícula em turmas (etapa 4): plano e decisões

**Objetivo:** matrícula de verdade nas turmas de projetos e escolinhas, para a própria pessoa ou um dependente, com
vagas, lista de espera e documentos, como no Festival. Spec: `docs/superpowers/specs/2026-12-07-dados-reais-design.md`,
seção "5. Matrícula em turmas (etapa 4)".

## Back (`apps/backend/src/matriculas`)

- Modelos novos (migration `20261210120000_matricula_turmas`): `Matricula` (protocolo `MTaa-XXXXXX`, turma, quem
  matriculou, dependente opcional, cópia do aluno com CPF e nascimento, status, prazo, fila), `MatriculaHistorico`
  (linha do tempo) e `TurmaDocumento` (documentos que a turma pede, como `ModalidadeDocumento`). O seed cria os
  documentos da turma só na criação (`DadosTurma.documentos`), como faz com a modalidade.
- Status `PENDENTE_DOCUMENTOS → EM_ANALISE → CONFIRMADA`, mais `LISTA_ESPERA` e `CANCELADA` (mesmo vocabulário da
  inscrição, então os selos do front são os mesmos). Sem documentos exigidos, a matrícula já nasce confirmada.
- Regras puras em `matricula-regras.ts`: idade de hoje (aniversário exato, a turma é contínua), status pelos
  documentos e prazo de 7 dias só enquanto faltam documentos. Prazo, aviso de 24 h e fila de 48 h reaproveitam as
  constantes de `inscricao-regras.ts`.
- `MatriculasService`: criar (turma travada com `FOR UPDATE`, matrículas abertas, idade, mesma pessoa por CPF não entra
  duas vezes, vaga ou fila), listar/ver as minhas (só quem matriculou; 404 para os outros), enviar documento (o
  reaproveitável vai para o perfil e recalcula também as inscrições do Festival da mesma pessoa), cancelar (promove a
  fila), confirmar a vaga e a lista do painel por projeto.
- Status é recalculado ao abrir as matrículas (lista, detalhe, painel) e antes de cada cancelamento por prazo: um
  documento enviado pelo perfil ou analisado no painel passa a valer sem depender de outro serviço chamar a matrícula.
- `PrazosMatriculaService`: tarefa a cada 15 min, como a das inscrições.
- Dependente com matrícula ativa não pode ser removido (409): a matrícula perderia o dono dos documentos.
- Vitrine: `Turma.inscritos` e `Turma.listaEspera` passam a vir das matrículas; `Turma.documentos` lista o que a turma
  pede.
- Rotas: `POST /matriculas`, `GET /matriculas/minhas`, `GET /matriculas/minhas/:id`,
  `PUT /matriculas/:id/documentos/:tipoSlug`, `POST /matriculas/:id/cancelar`, `POST /matriculas/:id/confirmar-vaga`
  e, só ADMIN, `GET /admin/projetos/:slug/matriculas`.

## Front

- `/matricula/[projeto]/[turma]` (pede login): escolha entre "Eu" e os dependentes, com quem está fora da faixa de
  idade desabilitado e o motivo; turma lotada vira "Entrar na lista de espera". Os cartões das turmas na página do
  projeto levam para lá.
- Minha conta › Inscrições ganha o bloco "Projetos e escolinhas"; `/minha-conta/matriculas/[id]` mostra a situação,
  os documentos com envio, a linha do tempo, confirmar vaga e cancelar.
- Painel: `/admin/projetos/[projeto]/matriculas`, com filtro por turma e situação; o projeto e cada turma têm o link.
- Visão geral do Festival no painel usa a mesma tela dos outros eventos (`VisaoGeralEvento`), com os números reais de
  vagas, ocupação e fila. Os gráficos e pendências do protótipo voltam com dados reais na etapa 5
  (`PainelFestival.tsx` ficou sem uso, para a etapa 5 aproveitar ou apagar).

## Para a etapa 5

- A análise de documentos do painel deve chamar `MatriculasService.recalcularDoDono(tx, donoChave)` junto com o das
  inscrições, para a matrícula mudar na hora (sem isso ela muda na próxima vez que alguém abre a matrícula ou a tarefa
  de prazos roda).
- A lista de documentos para análise precisa incluir os enviados por matrícula (`escopo` = id da matrícula para tipo
  não reaproveitável).

## Verificação

Build do shared-types, `tsc` do back e do front, lint, Jest e Vitest. O e2e (Playwright com MySQL) não rodou nesta
máquina (sem Docker).
