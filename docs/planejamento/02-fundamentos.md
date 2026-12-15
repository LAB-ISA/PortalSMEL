# 02. Fundamentos

## Conceitos do domínio

- **Evento:** acontecimento esportivo da cidade (o Festival de Verão é um deles). Tem modalidades.
- **Modalidade:** esporte dentro de um evento (surf, vôlei, altinha...). É uma competição ou um aulão, tem cor e ícone
  próprios e pode ter um gestor responsável.
- **Categoria:** divisão da modalidade com formato (individual, dupla, quarteto, sexteto), faixa de idade, gênero,
  vagas e janela de inscrição.
- **Inscrição:** a vaga de uma pessoa, dupla ou equipe numa categoria. Tem integrantes, documentos por integrante,
  prazo e situação (em andamento, confirmada, lista de espera, cancelada).
- **Projeto e turma:** escolinhas e projetos contínuos, com matrícula em turma (vaga ou lista de espera, documentos).
- **Responsável e dependente:** o adulto com conta inscreve a si e aos dependentes; o menor precisa da autorização do
  responsável legal.
- **Organização:** admin geral (tudo) e gestor de modalidade (só as modalidades dele).

## Regras de negócio

As regras originais estão em `docs/plano_arquitetura_festival_verao.md`, seção 1.2 (RN-01 a RN-09). Em resumo:

| Código | Regra |
|--------|-------|
| RN-01 | Inscrição gratuita, sem etapa de pagamento. |
| RN-02 | Um CPF numa só inscrição ativa por modalidade (pode competir em modalidades diferentes). |
| RN-03 | Formatos de equipe de 1 a 6 integrantes. |
| RN-04 | Vaga reservada na hora se houver; senão, lista de espera por ordem de chegada; inscrição só dentro da janela da categoria. |
| RN-05 | Cancelou uma inscrição que ocupava vaga: os arquivos são apagados e o primeiro da fila sobe. Aumentar vagas com fila pede confirmação. |
| RN-06 | Documentos obrigatórios por pessoa, reaproveitados entre inscrições; recusa pede só o arquivo recusado. |
| RN-07 | Faixa de idade esportiva calculada pelo ano; menor de 18 na abertura das inscrições exige responsável e autorização. |
| RN-08 | Conta do cidadão só para maiores de 18, separada da conta da organização. |
| RN-09 | No dia da prova, presença marcada como presente ou faltou, sem mexer na fila. |

Regras que vieram depois, com o uso:

- Prazo de 7 dias para completar a inscrição (aviso 24 h antes); vencido, cancela e a vaga vai para a fila.
- Quem sobe da fila tem 48 h para confirmar a vaga.
- Dupla e equipe entram pelo **link da equipe**: quem abre cria a conta ali e já entra na equipe.
- Documento novo exigido numa modalidade vale para quem já está inscrito, com aviso antes de salvar.
- Documentos sem uso são apagados depois de `DOCUMENTOS_RETENCAO_DIAS` dias (LGPD).

## Referências

- Site da Prefeitura de Saquarema (identidade visual de referência): https://www.saquarema.rj.gov.br/
- Formulários antigos do Colab (edições 2025 e 2027), de onde saíram as regras do plano original.
- Operação do dia a dia (criar evento, confirmar e-mail sem SMTP, bloqueios): `docs/operacao.md`.
