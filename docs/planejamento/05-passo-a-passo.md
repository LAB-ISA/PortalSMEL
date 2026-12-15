# 05. Passo a passo

Legenda: `[ ] a fazer`, `[~] em andamento`, `[x] feito`. O detalhe de cada entrega está em `docs/roadmap.md`.

## Base

- [x] Back-end do Festival: cadastro, login, modalidades, inscrições com vagas e fila, documentos
  (`docs/plano_arquitetura_festival_verao.md`)
- [x] Monorepo juntando front e back (pnpm + Turborepo)
- [x] Portal da Secretaria, fase 1: identidade da Prefeitura, eventos, projetos, notícias, calendário e resultados
  (`docs/superpowers/specs/2026-12-03-portal-esporte-lazer-design.md`)

## Dados reais

- [x] Etapa 1: conta do cidadão, dependentes e documentos do perfil (`feat/conta-real`)
- [x] Etapa 2: conteúdo público vindo da API e painel de conteúdo (`feat/conteudo-publico`)
- [x] Etapa 3: inscrição no Festival com link da equipe e autorização do menor (`feat/inscricao-festival`)
- [x] Etapa 4: matrícula em turmas (`feat/matricula-turmas`)
- [x] Etapa 5: painel do Festival conectado à API (`feat/painel-festival`)
- [x] Etapa 6: login único (`feat/login-unico`)

## Plano de melhorias (`docs/plano-melhorias.md`)

- [x] Fase 0: correções da análise
- [x] Fase 1: balcão, check-in e súmula, aviso em massa, gestores, "O que fazer hoje", categoria certa, pendências,
  comprovante, lembrete, Open Graph, documento pela câmera, IP real
- [x] Fase 2: mesa de documentos rápida, matrículas no painel, histórico de ações, categorias em lote, busca,
  planilha do evento
- [x] Fase 3: prestação de contas, LGPD, monitoramento, CI, WhatsApp por botão

## Depois do plano de melhorias

- [x] Central de notificações e Minha conta simplificada
- [x] Análise de segurança (`fix/seguranca`) e código por e-mail no painel
- [x] Atendimento, cor e ícone da modalidade, certificado e pesquisa de satisfação
- [x] E-mails com a identidade da Secretaria
- [x] Histórico do atleta (`feat/historico-atleta`)
- [x] Galeria de fotos por evento (`feat/galeria-fotos`)
- [x] Revisão completa de segurança (PR #96; ADR-0001 a ADR-0003)
- [x] Pendências pequenas da revisão (`chore/pendencias-pequenas`)

## Preparação para o Festival (`docs/superpowers/specs/2026-12-15-preparacao-festival-design.md`)

- [x] Abertura das inscrições com hora marcada, para o evento inteiro (`feat/abertura-hora-marcada`)
- [ ] Página de status no dia da prova
- [x] Teste de carga da abertura das inscrições (`chore/teste-carga-abertura`); achou vaga a mais com acesso simultâneo,
  corrigido em `fix/vagas-na-abertura` ([ADR-0004](../adr/0004-transacoes-em-read-committed.md))

## Colocar no ar (`infra/README.md`)

- [ ] E-mail institucional (SMTP) com SPF, DKIM e DMARC no domínio da Prefeitura
- [ ] Domínio com HTTPS, firewall, segredos de produção, cron do backup e dos alertas, ClamAV e chaves `age`
- [ ] Revisão jurídica da política de privacidade, com o contato do encarregado de dados

## Pode vir depois

- [ ] Correção de CPF e de data de nascimento pelo Atendimento
- [ ] E-mail depois da prova convidando para a pesquisa de satisfação
- [ ] Avisos automáticos por WhatsApp pela API oficial (custo por mensagem)
