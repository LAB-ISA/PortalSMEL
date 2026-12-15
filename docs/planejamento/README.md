# Planejamento do Portal SMEL

Painel do planejamento do Portal da Secretaria de Esporte e Lazer de Saquarema. Esta pasta foi montada em 15/12/2026, com
o projeto já em andamento, juntando o que estava previsto nos documentos de planejamento que já existiam. Esses
documentos continuam valendo e são a fonte de cada parte:

- `docs/plano_arquitetura_festival_verao.md`: o plano original do Festival de Verão (regras de negócio, requisitos,
  banco, segurança e roteiro do back-end).
- `docs/superpowers/specs/2026-12-03-portal-esporte-lazer-design.md`: a virada de site do Festival para portal da
  Secretaria.
- `docs/plano-melhorias.md`: as melhorias de 08/12/2026, em fases.
- `docs/roadmap.md`: o que já foi entregue, PR a PR, e os próximos passos.
- `docs/superpowers/specs/` e `docs/superpowers/plans/`: o design e o plano de cada funcionalidade maior.

Decisões que mudaram o previsto ficam em `docs/adr/`.

## Partes

| Parte | Assunto |
|-------|---------|
| [01-objetivo.md](01-objetivo.md) | Problema, público, resultado esperado e o que fica de fora |
| [02-fundamentos.md](02-fundamentos.md) | Domínio, conceitos e regras de negócio |
| [03-requisitos.md](03-requisitos.md) | Requisitos funcionais e não funcionais |
| [04-ferramentas.md](04-ferramentas.md) | Stack, serviços e bibliotecas, e por quê |
| [05-passo-a-passo.md](05-passo-a-passo.md) | Etapas do desenvolvimento, com status |

## Status geral (15/12/2026)

- **Feito:** back-end, portal público, conta do cidadão, inscrição no Festival, matrícula em turmas, painel completo,
  plano de melhorias (fases 0 a 3), histórico do atleta, galeria de fotos, revisão de segurança (PR #96) e as
  pendências pequenas que ficaram dela.
- **Preparação para o Festival:** abertura com hora marcada e teste de carga feitos (o teste achou e corrigiu vaga a mais na abertura, ADR-0004); página de status do dia a fazer.
- **Falta para colocar no ar:** e-mail institucional (SMTP com SPF, DKIM e DMARC), domínio com HTTPS e o servidor
  configurado (`infra/README.md`), e a revisão jurídica da política de privacidade.
- **Pode vir depois:** correção de CPF e data de nascimento pelo Atendimento, e-mail convidando para a pesquisa de
  satisfação e avisos automáticos por WhatsApp pela API oficial.

Detalhe de cada etapa em [05-passo-a-passo.md](05-passo-a-passo.md).
