# Inscrição no balcão (Fase 1, bloco 4)

Item 1 do `docs/plano-melhorias.md`.

## Por quê
Hoje só a própria pessoa se inscreve pelo site. Quem não tem internet, não se dá bem com o celular ou vai até a
Secretaria fica sem caminho, e a organização acaba anotando no papel.

## Objetivos
- No painel, a organização busca a pessoa pelo CPF. Se não existir, cria a conta ali mesmo; o e-mail é opcional.
- Faz a inscrição numa categoria do evento. A pessoa declara que leu e aceita o regulamento e o termo, e fica
  registrado no histórico que a inscrição foi feita no balcão e por quem.
- Envia os documentos na hora, com a câmera do celular ou do computador ou com um arquivo.
- As mesmas regras do site continuam valendo: idade, vagas e lista de espera, CPF repetido na categoria e prazo de 7
  dias para os documentos.

## Fora do escopo
- **Dupla, equipe ou menor no balcão.** O balcão inscreve o adulto que vai competir. Numa dupla ou equipe, os outros
  atletas entram pelo link de convite, que a pessoa recebe no comprovante ou por e-mail. Se for preciso, fica para
  uma próxima fase.
- **Aprovar o documento na mesma tela.** Ele segue para a análise normal, que pode ser feita logo em seguida em
  Documentos.

## Abordagens consideradas
1. **O painel age em nome da conta da pessoa (escolhida).** A conta é criada ou encontrada pelo CPF, e o back chama
   os mesmos `InscricoesService.criar` e `enviarDocumento` com o id dela. Todas as regras ficam num lugar só.
2. Inscrição "sem conta" (avulsa) só para o balcão. Exigiria duplicar as regras e criar um tipo novo de inscrição.
3. Login como a pessoa (personificação). É arriscado e confunde a auditoria.

## Desenho
### Back
Tudo em `/admin/balcao`, para a administração e o gestor. O gestor só inscreve nas modalidades dele.
- **`GET pessoa?cpf=`** devolve `{ id, nomeCompleto, dataNascimento, email }`, com o e-mail mascarado, ou 404.
- **`POST pessoa`** recebe `{ nomeCompleto, cpf, dataNascimento, email?, telefone? }`.
  - Valida como no cadastro: nome e sobrenome, CPF válido e 18 anos ou mais. Responde 409 se o CPF ou o e-mail já
    existirem.
  - A conta nasce com o e-mail confirmado (os documentos foram conferidos pessoalmente), o aceite dos termos
    registrado e uma senha aleatória.
  - Com e-mail, manda um aviso para a pessoa criar a senha em "Esqueci a senha".
  - Sem e-mail, usa o endereço técnico `<cpf>@sem-email.invalid`. O `MailService` não manda nada para `.invalid`.
- **`POST inscricoes`** recebe `{ usuarioId, categoriaId, camiseta?, emergenciaNome?, emergenciaTelefone?,
  aceiteImagem, aceiteRegulamento: true, aceiteTermo: true }`. Chama `InscricoesService.criar` (com a pessoa
  competindo) e registra no histórico "Feita no balcão por <nome>".
- **`GET inscricoes/:id`** devolve o detalhe, com os documentos pedidos.
- **`PUT inscricoes/:id/integrantes/:integranteId/documentos/:tipoSlug`** recebe o arquivo em multipart e chama
  `enviarDocumento` como se fosse o dono.

### Front
`/admin/eventos/[evento]/balcao`, com o item "Inscrição no balcão" no grupo Inscrições. É um assistente de 3 passos:
1. **Pessoa:** busca pelo CPF; achou, confirma; não achou, mostra o formulário de conta nova.
2. **Inscrição:** categoria (com a modalidade), camiseta, contato de emergência, uso de imagem e as duas declarações
   obrigatórias.
3. **Documentos:** um campo por documento, com `accept="image/*,application/pdf"` e `capture` desligado, para o
   navegador oferecer câmera ou arquivo. Mostra a situação de cada um e o protocolo, e tem o botão "Nova inscrição".

Funções puras em `src/lib/balcao.ts`: limpar e validar o CPF e montar a lista de categorias do evento.

## Testes
- **Jest** (`BalcaoService`):
  - busca por CPF;
  - criação com e sem e-mail, CPF repetido com 409 e menor de idade;
  - inscrição chamando `criar` e registrando o histórico;
  - gestor de outra modalidade com 403;
  - documento enviado em nome do dono.
- **Jest:** o `MailService` ignora `.invalid`.
- **Vitest:** `lib/balcao.ts` e as ações.
- **Playwright:**
  1. A Carla cria uma pessoa sem e-mail.
  2. Inscreve no surf.
  3. Envia os 3 documentos (PDF).
  4. A inscrição aparece em análise, e o histórico registra o balcão.
  5. Axe na tela.
