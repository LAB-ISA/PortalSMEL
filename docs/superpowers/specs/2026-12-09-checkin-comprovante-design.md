# Check-in no dia da prova e comprovante com QR (Fase 1, bloco 2)

Itens 2 e 8 do `docs/plano-melhorias.md`.

## Por quê
No dia da prova a organização precisa conferir rápido quem chegou, muitas vezes pelo celular, na areia e com sinal
fraco. Hoje a presença só é marcada abrindo cada linha da tabela de inscrições. O atleta, por sua vez, não tem um
comprovante para mostrar na chegada.

## Objetivos
- Tela de check-in por categoria, pensada para o celular: busca por nome, equipe, protocolo ou CPF e um toque para
  marcar presente ou faltou (e desfazer).
- Súmula para imprimir (por categoria ou do evento todo) para quando não houver sinal.
- Comprovante da inscrição confirmada, para imprimir ou salvar em PDF, com um QR que abre o check-in já na inscrição.

## Fora do escopo
- Leitor de QR dentro do site. A câmera do celular já abre o link do QR, e o painel exige login.
- Check-in offline (fila local de marcações). A súmula impressa cobre a falta de sinal.
- Gerar PDF no servidor. O navegador imprime ou salva em PDF a partir da página.

## Abordagens consideradas
1. **QR com o link do check-in (escolhida).** O QR guarda `<site>/admin/eventos/<evento>/check-in?protocolo=<p>`. A
   câmera de qualquer celular abre o link, e quem não é da organização cai no login. Não precisa de biblioteca de
   leitura nem de permissão de câmera no site.
2. QR só com o protocolo e um leitor no painel (biblioteca JS mais a permissão da câmera). Dá mais trabalho, e o
   leitor nativo resolve.
3. PDF gerado no servidor. Exigiria uma dependência pesada; a impressão do navegador já salva em PDF.

## Desenho
- **Back:** a listagem `GET /admin/inscricoes` passa a devolver o `cpf` de cada integrante, só os dígitos ou null, para
  a busca. Presença continua em `PATCH /admin/inscricoes/:id/presenca`, que só aceita inscrição confirmada.
- **Front, check-in:** `/admin/eventos/[evento]/check-in`, com item "Check-in" no grupo Inscrições do menu.
  - Mostra só as inscrições confirmadas.
  - Seletor de categoria com o contador de presentes, busca, e cartões com botões grandes "Chegou", "Faltou" e "Desfazer".
  - Com `?protocolo=`, já abre a categoria da inscrição e filtra por ela.
  - O gestor vê só as modalidades dele, porque a API filtra.
- **Front, súmula:** `/admin/sumula/[evento]?categoria=`, fora do layout do painel para imprimir limpo. Uma tabela por
  categoria (nº, protocolo, atletas, equipe, caixas de presente e faltou, assinatura) e quebra de página entre categorias.
- **Front, comprovante:** `/minha-conta/inscricoes/[id]/comprovante`, fora do layout do site.
  - Inscrição confirmada: mostra evento, modalidade, categoria, protocolo, atletas, data, horário, local e o QR em SVG
    (pacote `qrcode`, gerado no servidor), além do botão "Imprimir ou salvar em PDF".
  - Inscrição em outro status: explica que o comprovante sai quando ela for confirmada.
  - O detalhe da inscrição ganha o link para o comprovante.
- **Endereço do site no QR:** `SITE_URL` no `.env.local` do front. Sem ele, usa o host do pedido.
- **Funções puras** em `src/lib/checkin.ts`: filtrar, agrupar por categoria com contadores e montar a URL do QR.

## Testes
- Jest: o `cpf` aparece na listagem do painel.
- Vitest: `lib/checkin.ts` (busca sem acento, CPF com ou sem pontuação, protocolo, contadores e URL).
- Playwright, rodando só no computador porque grava no banco:
  1. Cria uma conta, inscreve, envia os documentos e a Carla aprova pela API, o que deixa a inscrição confirmada.
  2. O atleta abre o comprovante e vê o QR e o protocolo.
  3. A Carla abre o link do QR, marca "Chegou" e desfaz.
  4. A súmula lista o atleta.
  5. Axe nas telas novas.
