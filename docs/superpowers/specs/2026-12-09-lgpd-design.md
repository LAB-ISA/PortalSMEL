# Privacidade e LGPD (Fase 3, item 22)

## Por quê
O portal guarda RG, atestado e termos de adultos e de menores. Hoje não há página de privacidade própria (só um
resumo no modal do cadastro), a pessoa não consegue apagar a conta e os documentos ficam guardados para sempre.

## O que muda
1. **Página `/privacidade`** (pública, no rodapé e no modal do cadastro) com a política completa: dados coletados,
   finalidade, quem acessa, quanto tempo guardamos, direitos do titular e como exercê-los.
2. **Excluir minha conta** (Minha conta › Dados): pede a senha e uma confirmação. `POST /users/me/excluir { senha }`.
   - Cancela as inscrições e matrículas ativas da pessoa (a vaga volta para a fila, com os avisos de sempre).
   - Tira a pessoa das equipes de outros responsáveis em que ela era só integrante.
   - **Apaga** os documentos (linhas e arquivos) dela, dos dependentes e dos menores sem conta das inscrições dela,
     além dos dependentes.
   - **Anonimiza** o que precisa ficar para a prestação de contas e a organização do evento: a conta, os
     integrantes das inscrições e as matrículas ficam como "Participante removido", sem CPF, contato, nome nem
     bairro; da data de nascimento fica só o ano (para faixa etária). O nome some também do texto da linha do tempo.
   - Encerra a sessão, avisa por e-mail e a conta deixa de existir para login e cadastro (o CPF e o e-mail ficam
     livres para um cadastro novo).
3. **Prazo para apagar documentos** (`RetencaoDocumentosService`, todo dia às 3h30, horário de Brasília): apaga o
   documento (linha e arquivo) quando a pessoa não tem mais uso para ele há mais de `DOCUMENTOS_RETENCAO_DIAS` dias
   (padrão 90, mínimo 30).
   - Documento de uma inscrição: quando o evento terminou há mais do que o prazo ou a inscrição foi cancelada ou recusada há mais do que o prazo.
   - Documento de uma matrícula: quando a matrícula foi cancelada há mais do que o prazo.
   - Documento do perfil (RG): quando está parado há mais do que o prazo e a pessoa não tem inscrição ativa em evento que
     ainda não passou do prazo, nem matrícula ativa.
   - Quem precisar de novo envia de novo (a página da inscrição e Minha conta mostram "faltando", como hoje).
4. **Pedido por quem não consegue entrar:** a página diz que o pedido é feito pessoalmente na Secretaria, com documento
   de identidade (o endereço é o do rodapé; não inventamos e-mail de contato).

## Abordagens consideradas
- **Apagar a linha do usuário** (`DELETE`): bloqueado pelas chaves (`Restrict`) das inscrições e matrículas e perderia
  a prestação de contas. Descartado.
- **Anonimizar** (escolhido): mantém os números e some com a pessoa.
- **Retenção só por `updatedAt` do documento:** apagaria o RG de quem se inscreveu em outro evento semana passada.
  Descartado em favor da regra por uso.

## Fora do escopo
Exportar os dados da pessoa (portabilidade), aviso por e-mail antes de apagar documentos, exclusão de contas da organização.

## Testes
Jest: exclusão (ordem, anonimização, arquivos apagados só depois, senha errada, nada some de outra pessoa) e retenção
(cada regra). Vitest: texto da política e ação. Playwright: política com axe; criar conta, excluir, não consegue entrar.
