# Avisos por WhatsApp (por botão) — design

Item 25 do `docs/plano-melhorias.md`. O público está no WhatsApp; a organização quer chamar quem foi convocado da fila ou
quem está com documento pendente sem copiar telefone e digitar mensagem.

## Decisão do usuário
**Sem API do WhatsApp**: só botão que abre o WhatsApp com a mensagem pronta. Sem token, fila ou custo.

## Fora do escopo
Envio automático, recebimento de respostas, lembretes agendados por WhatsApp (o lembrete da véspera segue por e-mail),
botão para o cidadão (o compartilhar do WhatsApp já existe).

## Abordagens
1. API oficial (Cloud API): descartada pelo usuário e exigiria conta comercial e templates aprovados.
2. **Botão `wa.me` com texto pronto (escolhida).**
3. Copiar a mensagem para a área de transferência: um passo a mais e não abre a conversa.

## Desenho
- `src/lib/whatsapp.ts` (funções puras, Vitest): `numeroWhatsapp` (normaliza para 55 + DDD + número; fixo, curto e DDD
  inválido viram `null`), `linkWhatsappPara` (endereço fixo `wa.me`, texto com `encodeURIComponent`),
  `mensagemConvocacao`, `mensagemDocumentos`.
- `BotaoWhatsapp` (admin): link `target=_blank rel="noopener noreferrer"`; não renderiza sem telefone válido.
- Usos: convocadas da lista de espera (telefone vindo da inscrição) e gaveta da inscrição, no telefone de quem foi
  selecionado, com os documentos pendentes ou recusados dele.

## Segurança e privacidade
O destino é sempre `wa.me`; dado do cidadão só entra como dígitos do número e texto codificado (testado com texto que
tenta trocar o endereço). O telefone só aparece para quem já vê a inscrição no painel (admin ou gestor da modalidade).
