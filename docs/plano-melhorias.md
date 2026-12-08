# Plano de melhorias do portal

Análise feita em 08/12/2026, navegando no site e no painel (computador e celular) e lendo o código da `main`.
O Festival começa em **10/01/2027** e as inscrições já estão abertas, então a ordem abaixo prioriza o que ajuda
**antes e durante** o evento.

Legenda de esforço: **P** (horas), **M** (1 a 3 dias), **G** (uma semana ou mais).

---

## Fase 0: correções que apareceram na análise (P, fazer já)

| # | Onde | O que está errado | Correção |
|---|------|-------------------|----------|
| 1 | Painel › Visão geral do evento e cabeçalho do evento no site | "Inscrições até ." fica vazio quando nenhuma categoria tem data de fim | Esconder a linha ou usar a data do evento |
| 2 | Painel › Categorias e vagas | Aparece "livre anos · Livre" | Mostrar "Idade livre" |
| 3 | Calendário | Título "Janeiro De 2027"; itens com título "Início Altinha" ou "08:00h (Escolinha…) Futevôlei" | "Janeiro de 2027"; título = modalidade, horário numa linha própria |
| 4 | Página do Festival | Indicador "R$ 0 para se inscrever" | "Inscrição gratuita" |
| 5 | Início, projetos, notícias e painel | Projeto ou notícia sem foto mostra um bloco cinza vazio | Imagem padrão por tipo (cores da Prefeitura + ícone) |
| 6 | Futmesa (site e painel) | Aparece como "Dupla", mas tem categoria individual | Mostrar "Individual e dupla" quando as categorias misturam formatos |
| 7 | Ícones das modalidades | Altinha, Bodyboard, Canoa, Canoagem, Skimboard e SUP usam o mesmo ícone de bola | Pictograma próprio para cada uma |
| 8 | Painel em notebook (768 px de altura) | "Resultados" e "Relatórios" ficam escondidos na rolagem do menu | Menu mais compacto |
| 9 | Minha conta no celular | Abas cortadas na lateral; "Olá, Marina" repete o cartão de cima | Abas em rolagem com indicação, tirar a saudação repetida |
| 10 | Mesa de documentos | A prévia do arquivo fica em branco; nome "RG CÃ³pia.pdf" com acento quebrado | Mostrar imagem/PDF na própria tela; conferir se o nome quebrado é dado antigo ou algum envio sem correção |
| 11 | Avaliação de documento | O documento é salvo antes do recálculo das inscrições, em transações separadas | Tudo numa transação só (como já foi feito na mudança de documentos da modalidade) |

---

## Fase 1: antes e durante o Festival (prioridade alta)

### Para quem administra
1. **Inscrição no balcão (M).** Hoje só a própria pessoa se inscreve pelo site. Quem não tem internet ou chega
   na Secretaria fica sem caminho. O painel deveria criar a conta e a inscrição em nome da pessoa (com aceite
   registrado e documentos enviados por foto na hora).
2. **Check-in no dia da prova (M).** Lista por categoria, pensada para o celular, com busca por nome/CPF e um toque
   para marcar presença (a API de presença já existe). Versão para imprimir (súmula) para quando não houver sinal.
3. **Aviso em massa para inscritos (M).** Mandar e-mail para todos de uma categoria ou modalidade (chuva, mudança de
   horário ou local), com registro de quem mandou e quando.
4. **Gestores de modalidade pela tela (P/M).** O back já tem `GET/POST/PATCH /admin/gestores`, mas não há tela. Hoje
   não dá para cadastrar um coordenador nem trocar quem cuida de cada modalidade sem mexer no banco.
5. **"O que fazer hoje" na entrada do painel (M).** Documentos esperando análise, convocações da fila perto de vencer,
   inscrições que vencem em 24 h, categorias quase lotadas. A API de pendências (`/admin/dashboard/pendencias-eventos`)
   já existe.

### Para quem se inscreve
6. **"Qual categoria é a minha?" (M).** Na página da modalidade, destacar as categorias que servem para a idade e o
   gênero da pessoa (e de cada dependente) e esconder o resto atrás de "ver todas". No celular, o surf mostra
   10 categorias seguidas, cada uma com um botão grande.
7. **Pendências em destaque na Minha conta (M).** No topo da visão geral: "Falta enviar o atestado da inscrição FV-123
   até 15/01 [Enviar agora]", com contagem regressiva. Hoje a pessoa precisa abrir cada inscrição para descobrir.
8. **Comprovante da inscrição (M).** Página/PDF com protocolo, categoria, data, local e um QR que a organização lê no
   check-in (item 2).
9. **Lembrete da prova (P/M).** E-mail na véspera com horário, local (link do Google Maps) e o que levar, e botão
   "adicionar ao calendário" (.ics / Google Agenda) na inscrição e no calendário.
10. **Prévia bonita ao compartilhar (P).** Open Graph (imagem, título e descrição) por evento, modalidade e notícia,
    mais `sitemap.xml` e `robots.txt`. O link do Festival e o link da equipe são muito compartilhados no WhatsApp.
11. **Documento pela câmera do celular (P).** O campo de envio abrir a câmera direto e reduzir o tamanho da foto
    antes de mandar (menos erro de "arquivo grande demais").

### Operação
12. **Avisar migrations pendentes ao subir o dev (P).** O erro de hoje (`tentativas_login` não existe) vai se
    repetir sempre que alguém subir uma migration: o `pnpm dev` deveria checar `prisma migrate status` e avisar.
13. **IP real de quem acessa (P).** O Next chama a API sem repassar o IP do cidadão, então em produção o limite de
    tentativas vale para o site inteiro, e não por pessoa. Com muita gente se inscrevendo ao mesmo tempo, pode bloquear
    todo mundo.
14. **E-mail de verdade em produção (P/M).** SMTP institucional com SPF/DKIM (senão os avisos caem no spam) e nova
    tentativa quando o envio falha. Hoje a falha só vai para o log.

---

## Fase 2: depois que o Festival estiver rodando

15. **Mesa de documentos mais rápida (M).** Atalhos de teclado (aprovar, recusar, próximo), motivos de recusa
    prontos ("ilegível", "vencido", "não é o documento pedido"), filtro por evento/modalidade e prévia na tela.
16. **Matrículas no painel (M).** Cancelar matrícula (com motivo, liberando a vaga para a fila) e criar/editar turmas
    (hoje só leitura).
17. **Histórico de ações da organização (M).** Quem aprovou, recusou, cancelou, mudou vagas ou documentos, e quando.
    Ajuda a responder reclamação e a prestar contas.
18. **Criar categorias mais rápido (P).** Duplicar uma categoria e criar várias de uma vez (o Festival tem 68).
19. **Busca no site (M).** Um campo só para eventos, modalidades, projetos e notícias.
20. **Exportação do evento inteiro (P).** Hoje o CSV é por categoria; a organização vai querer uma planilha única.

## Fase 3: médio prazo

21. **Relatório para prestação de contas (M).** Participantes por idade, gênero, bairro e modalidade; presença
    contra inscrição; comparação entre edições.
22. **Privacidade e LGPD (M).** Página de política de privacidade, pedido de exclusão de conta e prazo para apagar
    documentos depois do evento (hoje ficam guardados para sempre).
23. **Monitoramento (P/M).** Alerta quando a API cai ou dá erro (Sentry ou similar) e teste periódico do backup.
24. **CI no GitHub (P).** Rodar build, testes, lint e e2e em cada PR (o roadmap já cita).
25. **Avisos por WhatsApp (G).** Lembrete e mudança de horário pelo WhatsApp, que é onde o público está.
26. **Atualizar o `docs/roadmap.md` (P).** As fases 2 a 4 aparecem como "próximos passos", mas já foram feitas.

---

## Ordem sugerida

1. Fase 0 inteira, num PR só de correções (cerca de 1 a 2 dias).
2. Da Fase 1, primeiro o que evita problema no dia: **13 (IP)**, **4 (gestores)**, **2 (check-in)**, **3 (aviso em
   massa)** e **1 (balcão)**; depois o que reduz dúvida do cidadão: **7**, **6**, **8**, **9**, **10**, **11**.
3. Fase 2 em janeiro, conforme o que a organização mais sentir no uso real.
