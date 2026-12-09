# Aviso em massa, lembrete da prova e e-mail com nova tentativa (Fase 1, bloco 3)

Itens 3, 9 e 14 do `docs/plano-melhorias.md`.

## Por quê
- Choveu ou o horário mudou: hoje a organização não tem como avisar todos os inscritos de uma vez.
- Gente esquece a prova. Um e-mail na véspera com horário, local e o que levar reduz faltas.
- Hoje, quando o SMTP falha, o aviso se perde (só vai para o log). Com envio em massa isso piora.

## Objetivos
- **Aviso em massa:** a administração ou o gestor da modalidade escreve assunto e mensagem e escolhe a modalidade,
  ou uma categoria dela, e se a lista de espera entra. O envio fica registrado: quem mandou, quando, para quantos, e
  quantos já saíram, estão pendentes ou falharam.
- **Lembrete na véspera:** vai para as inscrições confirmadas da modalidade cuja `dataProva` é amanhã. Leva o
  horário, o local com link do Google Maps, o que levar e o link da inscrição. Sai uma vez só por inscrição.
- **Botão de agenda** ("Adicionar ao calendário"): Google Agenda e arquivo `.ics`, no detalhe da inscrição e no
  calendário do site.
- **Nova tentativa de e-mail:** avisos que falham entram numa fila no banco e são reenviados com espera crescente.
- **Documentação de produção:** SMTP institucional com SPF, DKIM e DMARC.

## Fora do escopo
- WhatsApp (Fase 3).
- Mensagem com HTML formatado ou anexo. É texto simples, com parágrafos.
- Configurar o SMTP da Prefeitura. Isso depende deles; aqui só fica o passo a passo.

## Abordagens consideradas
1. **Fila no banco para avisos, com uma tarefa que processa (escolhida).** O aviso em massa entra direto na fila, e o
   processamento começa na hora, em segundo plano. Os avisos de sempre só entram na fila quando o envio direto falha.
   Sobrevive a reinício e vale para mais de um processo, porque cada e-mail é reservado antes de ser enviado.
2. Tentar de novo em memória (`setTimeout`). Perde tudo no reinício.
3. Serviço externo de fila (Redis/BullMQ). É uma dependência nova de infraestrutura, desproporcional para o volume.

Os e-mails de confirmação de conta e de redefinição de senha ficam fora da fila. A pessoa vê o erro na hora e pede
de novo, e assim o token não fica guardado.

## Desenho
### Banco (uma migration)
- `emails_pendentes`: `para`, `assunto`, `texto`, `html`, `tentativas`, `proxima_tentativa_em`, `ultimo_erro`,
  `enviado_em`, `falhou_em`, `aviso_id?` e `created_at`. Depois de enviado, texto e HTML são apagados.
- `avisos_inscritos`: `admin_id`, `modalidade_id`, `categoria_id?`, `assunto`, `mensagem`, `incluiu_lista_espera`,
  `destinatarios` e `created_at`.
- `inscricoes.lembrete_enviado_em`.

### Back
- **`FilaEmailService`:**
  - `enfileirar` guarda o e-mail na fila.
  - `processar(agora)` roda a cada 5 min e também logo depois de um aviso em massa. Reserva cada e-mail adiando a
    próxima tentativa em 10 min (com `updateMany` condicional) e envia.
  - Se der certo, marca `enviado_em` e limpa o corpo.
  - Se falhar, conta a tentativa e espera 5 min, 15 min, 1 h, 3 h e 12 h. Depois da 6ª falha, marca `falhou_em`.
- **`MailService.avisar`:** quando o envio falha, enfileira em vez de só registrar no log. O `MailService` ganha
  `montarAviso` (puro, que devolve a mensagem pronta) e `enviarMensagem`, usados pela fila.
- **`POST /admin/avisos`** recebe `{ modalidadeId, categoriaId?, assunto, mensagem, incluirListaEspera?, previa? }`.
  - Quem recebe: responsável e atletas com conta própria das inscrições que ocupam vaga, mais as da lista de espera
    se marcado. Um e-mail por pessoa.
  - O gestor só manda para as modalidades dele.
  - Com `previa: true`, devolve só `{ destinatarios }`; a tela usa isso para pedir confirmação.
- **`GET /admin/avisos?evento=`:** histórico com o nome de quem mandou e as contagens de enviados, pendentes e falhas.
  O gestor vê só os das modalidades dele.
- **`LembreteProvaService`:** `@Cron('0 9-20 * * *', { timeZone: 'America/Sao_Paulo' })` processa as inscrições
  confirmadas com prova amanhã e `lembrete_enviado_em` nulo. Avisa o responsável e os atletas com conta, e marca
  `lembrete_enviado_em`.

### Front
- **Tela de avisos:** `/admin/eventos/[evento]/avisos` ("Avisos" no grupo Inscrições). Formulário com modalidade,
  categoria (ou todas), lista de espera, assunto e mensagem.
  - Antes de enviar, pede confirmação mostrando "Mandar para N pessoas?".
  - Embaixo, o histórico.
- **`lib/agenda.ts`** (funções puras):
  - `horaDoHorario("8h30 às 12h")` devolve `"08:30"`.
  - `eventoDeAgenda(modalidade, evento)`.
  - `gerarIcs(...)`.
  - `linkGoogleAgenda(...)`.
  - Saquarema fica em UTC−3, sem horário de verão. Sem hora reconhecível, vira evento de dia inteiro. Com hora,
    duração padrão de 4 h.
- **Rotas e componentes de agenda:**
  - Route Handler `/agenda/[evento]/[modalidade]` devolve o `.ics`.
  - Componente `AdicionarAgenda` no detalhe da inscrição ativa e em cada prova do calendário.

## Testes
- **Jest:**
  - Fila: reserva, sucesso limpa o corpo, espera crescente e desistência.
  - `avisar` enfileira quando o envio falha.
  - Avisos: destinatários sem repetição, lista de espera opcional, gestor de outra modalidade recebe 403, prévia não
    envia e histórico com contagens.
  - Lembrete: só confirmadas com prova amanhã, uma vez só.
- **Vitest:** `lib/agenda.ts` e a ação de aviso (prévia, depois confirmação).
- **Playwright:**
  - A Carla manda um aviso para a categoria de uma inscrição de teste e o e-mail capturado chega.
  - O histórico mostra o envio.
  - O botão de agenda aparece no detalhe.
