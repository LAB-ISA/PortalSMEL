# 03. Requisitos

Os requisitos originais do Festival estão em `docs/plano_arquitetura_festival_verao.md` (seção 1.3, RF-01 a RF-08).
Abaixo, a lista consolidada do portal, com a origem de cada um.

## Requisitos funcionais

### Site e cidadão

| Código | Requisito | Origem |
|--------|-----------|--------|
| RF01 | Página inicial com destaque, inscrições abertas, notícias e atalhos | Design do portal |
| RF02 | Eventos, modalidades e categorias com vagas e situação da inscrição | RF-01 original |
| RF03 | Projetos e escolinhas com matrícula em turma | Design do portal |
| RF04 | Notícias, calendário e resultados (tabela calculada dos jogos) | Design do portal |
| RF05 | Conta com cadastro (18+), confirmação de e-mail, login e recuperação de senha | RF-02 original |
| RF06 | Dependentes e documentos do perfil reaproveitáveis | Design do portal |
| RF07 | Inscrição individual, em dupla e em equipe, com link da equipe e autorização do menor | RF-03 original |
| RF08 | Minha conta: inscrições, pendências com prazo, documentos, histórico do atleta | RF-04 original |
| RF09 | Comprovante com QR, certificado de participação e pesquisa de satisfação | Plano de melhorias |
| RF10 | Galeria de fotos por evento, ligada aos resultados | Spec da galeria |
| RF11 | Exclusão da própria conta e política de privacidade | Plano de melhorias (LGPD) |

### Painel da organização

| Código | Requisito | Origem |
|--------|-----------|--------|
| RF20 | Login único com código por e-mail para a organização; perfis admin e gestor | RF-05 original |
| RF21 | Editar eventos e projetos; criar modalidades e categorias (também em lote) | RF-06 original |
| RF22 | Mesa de documentos com atalhos e filtro | RF-07 original |
| RF23 | Fila de espera, convocações e confirmações | RF-08 original |
| RF24 | Check-in no celular e súmula impressa | Plano de melhorias |
| RF25 | Inscrição no balcão em nome da pessoa | Plano de melhorias |
| RF26 | Aviso em massa por e-mail e lembrete da véspera | Plano de melhorias |
| RF27 | Gestores pela tela, "O que fazer hoje", histórico de ações | Plano de melhorias |
| RF28 | Resultados, notícias, fotos de capa, galeria e Instagram | Design do portal |
| RF29 | Planilha do evento inteiro e relatório para prestação de contas | Plano de melhorias |
| RF30 | Atendimento: achar a pessoa, reenviar confirmação, desbloquear login, excluir conta | Roadmap |

## Requisitos não funcionais

| Código | Requisito |
|--------|-----------|
| RNF01 | Celular primeiro: a maior parte do acesso é pelo telefone. |
| RNF02 | Acessibilidade: contraste, navegação por teclado, "reduzir movimento" respeitado, VLibras; testes com axe. |
| RNF03 | Segurança: autorização e dono do recurso checados na API, entrada validada, documentos em storage privado, antivírus, CSP, bloqueio de login, sessões revogáveis (ver `docs/adr/`). |
| RNF04 | Privacidade (LGPD): mínimo de dados no painel (CPF mascarado), retenção de documentos com prazo, exclusão da conta. |
| RNF05 | Desempenho: conteúdo público em cache com invalidação por tag; nada busca a API no build. |
| RNF06 | Operação: health check, alerta por e-mail em erro 500, backup cifrado com teste periódico. |
| RNF07 | Textos, código e documentação em português do Brasil. |
| RNF08 | Testes automáticos no CI: unidade (Jest e Vitest) e tela (Playwright, computador e celular). |
