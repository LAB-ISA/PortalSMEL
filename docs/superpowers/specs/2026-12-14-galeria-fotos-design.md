# Galeria de fotos por evento

- Data: 2026-12-14
- Status: aprovado na conversa (desenho curto); este documento registra o que foi combinado

## Por quê

Hoje o site só tem a foto de capa de cada evento e modalidade (`/admin/fotos` e a tela da modalidade). Depois de um
evento, a Secretaria quer mostrar como foi: quem participou procura a própria foto e quem não foi vê o tamanho do
evento. As páginas dos eventos são estilizadas uma a uma (o Festival tem a dele), então a galeria precisa caber nelas.

## Objetivos

- Uma seção **Fotos** na página de cada evento, com filtro por modalidade e a foto aberta em tela cheia (celular
  primeiro).
- No painel, a equipe sobe **várias fotos de uma vez** dentro do evento e marca a modalidade.
- Um campo opcional **álbum completo** (link para um álbum externo: Google Fotos, Flickr, Drive) para a cobertura toda
  do fotógrafo.
- A página de **resultados** do evento mostra as fotos de cada modalidade.

## Fora do escopo

- Guardar no nosso servidor a cobertura inteira do fotógrafo (centenas ou milhares de fotos): fica no álbum externo.
- Marcar pessoas nas fotos, reconhecimento facial, curtidas, comentários, download em lote.
- Galeria de projetos/escolinhas e de notícias.

## Anti-objetivos

- A página do evento ficar lenta no celular por causa das fotos.
- Foto de criança ficar no ar sem a equipe conseguir tirar na hora.

## Abordagens

1. **Fotos escolhidas no nosso servidor + link para o álbum completo** (escolhida). Reaproveita o
   `ImagensPublicasService` (WebP, 1920 px, nginx servindo direto). Poucas dezenas por evento cabem no disco e no
   backup.
2. Só link para álbum externo: zero disco, mas a página do evento não mostra foto nenhuma, só um botão.
3. Tudo no servidor (cobertura completa): pesa no disco e no backup cifrado, e o painel vira gerenciador de milhares
   de arquivos.

## Como funciona

### Dados

- Tabela nova `fotos_galeria`: `id`, `eventoId`, `modalidadeId?` (vazio = foto geral do evento), `arquivo` (WebP
  1920 px), `miniatura` (WebP ~640 px, para a grade), `legenda?` (até 160; vira o texto alternativo; sem legenda o alt é
  "Foto de <modalidade ou evento>"), `enviadaPorId`, `createdAt`. Sem ordem manual: mais recentes primeiro. O painel
  não apaga modalidade (só desativa), então a foto não fica órfã; remover a foto apaga os dois arquivos.
- `Evento.albumUrl?` (até 300): só `https://`, sem validação de domínio (é um link, o servidor nunca busca).
- Limite: **200 fotos por evento** (protege o disco; 409 com mensagem clara ao passar).

### API

- Público: `GET /eventos/:slug/fotos?modalidade=` (evento publicado; foto de modalidade inativa não aparece) →
  `{ albumUrl, fotos: [{ id, url, miniatura, legenda, alt, modalidadeSlug, modalidadeNome }] }`.
- Painel (admin e gestor; gestor só nas modalidades dele, foto geral só admin):
  `GET /admin/eventos/:id/fotos`, `POST /admin/eventos/:id/fotos` (multipart `arquivo`, `modalidadeId?`, `legenda?`;
  uma foto por pedido), `PATCH /admin/fotos-galeria/:id` (`legenda`, `modalidadeId`), `DELETE /admin/fotos-galeria/:id`.
  `PATCH /admin/eventos/:id` aceita `albumUrl` (só admin, como os outros dados do evento).
- Ownership no serviço (gestor fora da modalidade = 404, como o resto do painel). Histórico do painel registra envio
  e remoção.

### Site

- Componente `GaleriaEvento` (servidor) + `VisorFotos` (cliente, `<dialog>` em tela cheia, setas e teclado, fecha com
  Esc). Entra em `PaginaEvento` e `PaginaFestival` (herda as cores do tema). Mostra até 12 miniaturas e o link
  "Ver todas as fotos" para `/eventos/[evento]/fotos`, que tem a grade completa e o filtro por modalidade em links
  `?modalidade=` (funciona sem JavaScript). Sem fotos e sem álbum, a seção não aparece.
- `/resultados/[evento]`: em cada modalidade com fotos, uma faixa com até 4 miniaturas e o link para as fotos dela.
- Leitura com `'use cache'` e a tag nova `galeria`; as ações do painel chamam `updateTag("galeria")`.

### Painel

- Aba nova **Fotos** na área do evento (`/admin/eventos/[evento]/fotos`): escolhe a modalidade (ou "Geral"), seleciona
  várias fotos, o navegador reduz cada uma (`reduzirFoto`) e envia **uma por vez** pela Server Action (cabe no
  `bodySizeLimit`), com progresso "3 de 12" e a falha de cada uma sem parar as outras.
- Grade das fotos enviadas com legenda e modalidade editáveis e o botão Remover (com confirmação).
- Campo do álbum completo na mesma aba.

## Restrições

- Next 16 com `cacheComponents`: nada busca a API no build (`await connection()`).
- Imagens novas continuam servidas pelo nginx de `PUBLIC_STORAGE_PATH`; o nome segue `UUID.webp` (a miniatura é outro
  `UUID.webp`), então o Route Handler `/arquivos/publicos/[nome]` e o nginx não mudam.
- Acessibilidade: axe sem problema sério; visor com foco preso, Esc e botões com nome.
- LGPD: foto pública de evento público é responsabilidade da Secretaria; `docs/operacao.md` ganha o passo "pediram para
  tirar uma foto": a equipe remove no painel e o arquivo some na hora.

## Fica para quem constrói

- Tamanho exato da miniatura e qualidade do WebP, layout da grade, ícones.
- Nome dos componentes e arquivos além dos citados.
