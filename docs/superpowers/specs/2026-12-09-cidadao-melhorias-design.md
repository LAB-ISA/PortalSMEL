# Melhorias para quem se inscreve (Fase 1, bloco 6)

Itens 6, 7, 10 e 11 do `docs/plano-melhorias.md`. Tudo no front; a API não muda.

## Por quê
Quem se inscreve sofre em quatro pontos: acha a própria categoria no meio de muitas (o surf tem 10), descobre o que
falta só abrindo cada inscrição, compartilha links do site que chegam no WhatsApp sem prévia, e erra no envio do
documento por foto grande demais.

## 6. "Qual categoria é a minha?"
- Na página da modalidade, com a pessoa logada, o front busca o perfil e os dependentes e calcula quem cabe em cada
  categoria: idade esportiva (só o ano, como a API: ano da prova − ano de nascimento) dentro de `idadeMinima` e
  `idadeMaxima`, e gênero (`masculino` só MASCULINO, `feminino` só FEMININO; `misto` e `livre` servem a todos; sem
  gênero informado, o gênero não filtra).
- As categorias que servem para alguém vêm primeiro, com o selo "Serve para: Marina, Theo". As outras ficam num
  `<details>` "Ver as outras categorias (N)".
- Sem login, ou se nenhuma categoria serve para ninguém, a lista fica como hoje (todas abertas). Sem login aparece a
  dica "Entre para ver as categorias da sua idade".
- Função pura `categoriasParaPessoas(categorias, pessoas, ano)` em `src/lib/minha-categoria.ts`.

## 7. Pendências em destaque na Minha conta
- A caixa de pendências do topo da visão geral passa a dizer o que falta e até quando, com um botão de ação:
  - documento que falta (pendente ou recusado) numa inscrição com prazo: "Falta enviar o Atestado médico da
    inscrição FV27-0001 até 15/01" + "vence hoje / vence amanhã / faltam N dias" + **Enviar agora** (abre o detalhe da
    inscrição na seção de documentos);
  - vaga aberta na fila: "Confirme sua vaga no Surf até 12/01, 14h" + **Confirmar vaga**;
  - os outros passos urgentes de hoje (equipe incompleta, autorização) continuam, com **Ver inscrição**;
  - documento do perfil recusado continua, com **Enviar de novo**.
- Ordem: o prazo mais curto primeiro. Busca o detalhe só das inscrições em `pendente_documentos` (a lista não traz os
  documentos).
- Função pura `pendenciasDaConta(...)` em `src/lib/pendencias-conta.ts`.

## 10. Prévia ao compartilhar, sitemap e robots
- `generateMetadata` de evento, modalidade e notícia devolve `description`, `openGraph` (título, descrição, imagem
  absoluta, URL, `pt_BR`) e `twitter` (`summary_large_image`). A imagem é a capa do evento ou da notícia; a modalidade
  usa a do evento; sem capa, a foto padrão da página (`FOTO_PADRAO`). A origem vem de `origemDoSite()` (`SITE_URL`).
- `app/sitemap.ts`: páginas fixas, eventos publicados, modalidades, projetos e notícias publicadas.
- `app/robots.ts`: libera o site e bloqueia `/admin`, `/minha-conta`, `/inscricao`, `/arquivos/documentos`,
  `/convite`, `/autorizacao` e as páginas de acesso; aponta o sitemap.
- Os dois usam `origemDoSite()` (lê os cabeçalhos), então não rodam no build.
- Funções puras em `src/lib/compartilhar.ts`.

## 11. Documento pela câmera do celular
- Nos envios de documento do cidadão (detalhe da inscrição e Documentos do perfil) e no balcão, um botão **Tirar
  foto** (`accept="image/*"`, `capture="environment"`), visível só em tela de toque (`pointer: coarse`). O campo de
  arquivo continua.
- Antes de mandar, a foto (JPG, PNG, WebP ou o que o navegador conseguir abrir) é reduzida no navegador para no
  máximo 2000 px no lado maior, em JPEG 0,82, quando passa de 1,5 MB ou de 2000 px. PDF não muda. Se a redução
  falhar, vai o arquivo original. Vale também para a autorização do menor.
- Funções puras (`dimensoesReduzidas`, `deveReduzir`) em `src/lib/foto-documento.ts`; a parte do navegador
  (canvas) em `src/lib/reduzir-foto.ts`.

## Fora do escopo
A API não confere gênero na inscrição (o destaque é só uma ajuda). Contagem regressiva ao vivo (é calculada ao abrir
a página). Imagem de OG gerada (`opengraph-image`).

## Testes
- Vitest: `categoriasParaPessoas`, `pendenciasDaConta`, `metadadosCompartilhar` e `urlsDoSitemap`,
  `dimensoesReduzidas` e `deveReduzir`.
- Playwright: Marina vê no surf as categorias dela em destaque e as outras atrás de "Ver as outras"; sem login
  aparece a dica; a pendência de documento aparece na visão geral com "Enviar agora"; `robots.txt` e `sitemap.xml`
  respondem; a página do evento tem `og:image` absoluta; foto grande enviada pelo detalhe chega reduzida (JPEG).
