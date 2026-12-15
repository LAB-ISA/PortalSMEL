# Preparação para o Festival: abertura com hora marcada, status do dia e teste de carga

Data: 15/12/2026. Aprovado pelo usuário na conversa de 15/12/2026.

## Intenção

Deixar o portal pronto para o Festival de Verão 2027 (primeira prova em 10/01/2027) em três pontos:

1. **Abertura com hora marcada:** a inscrição abre sozinha no horário divulgado, igual para todo mundo, sem depender de
   alguém mexer no painel na hora.
2. **Status do dia da prova:** uma página do evento com as atualizações do dia (horário, local, clima), publicadas pela
   organização pelo celular, para tirar as perguntas repetidas do WhatsApp.
3. **Teste de carga:** saber antes se a API e o banco aguentam o pico da abertura das inscrições, sem vaga a mais.

São três entregas independentes, feitas nesta ordem, cada uma na sua branch: hora marcada, status, carga. A carga vem
por último porque o pico que ela simula é o da abertura com hora marcada.

## Fora do escopo

- Inscrição pelo site em outros eventos (descartada pelo usuário).
- E-mail ou notificação a cada atualização do status (a página só mostra; para e-mail já existe o aviso em massa).
- Teste de carga contra o servidor de produção.

## Anti-objetivos

- O site dizer "Em breve" depois que a inscrição já abriu (ou mostrar o botão antes, e a API recusar).
- A organização precisar de um computador para publicar o status.
- O teste de carga deixar dados de teste num banco que não seja o de teste.

---

## Parte 1: abertura com hora marcada

### Como é hoje

- A categoria já tem `inscricoesInicio`, `inscricoesFim` e `inscricoesAbertas`; a API recusa inscrição fora da janela
  (`estaComInscricoesEfetivamenteAbertas`, `apps/api/src/common/utils/janela-inscricao.util.ts`) e a
  `PATCH /admin/categorias/:id` já aceita as duas datas.
- O painel (`components/admin/EditorCategorias.tsx`) não tem campo para elas.
- O site recebe só a `situacao` já calculada (`aberta`, `em_breve`, `encerrada`), sem as datas, e a leitura pública fica
  em cache por minutos (`cacheLife("minutes")`): no minuto da abertura o site pode seguir mostrando "Em breve".

### Como fica

Decisão do usuário (15/12/2026): **a abertura vale para o evento inteiro**, não para cada modalidade ou categoria.

**Banco e API:**
- O evento ganha `inscricoesInicio` e `inscricoesFim` (opcionais; migration versionada). Ficam no evento, e não
  copiados para as categorias, para que categoria criada depois já nasça obedecendo à abertura do evento.
- A janela efetiva de uma categoria passa a ser a do evento somada à da própria categoria (abre no mais tarde dos dois
  inícios, fecha no mais cedo dos dois fins; `inscricoesAbertas` da categoria continua fechando à mão). A regra fica
  no shared-types e é a mesma na inscrição (`InscricoesService`), no cálculo da situação e no site.
- `PATCH /admin/eventos/:id` aceita `inscricoesInicio` e `inscricoesFim` (ISO ou `null`; só admin, como o resto dessa
  rota); início depois do fim = 400.
- `Categoria` pública ganha `abreEm`, `fechaEm` (a janela efetiva, ISO ou `null`) e `inscricoesAbertas`. O
  `inscricoesAte` do evento passa a considerar também o fim do evento.

**Painel (área do evento › Dados):**
- Campos "Inscrições abrem em" e "Inscrições fecham em" (data e hora, horário de Brasília; vazio = sem limite), com a
  ajuda "Vale para todas as modalidades e categorias do evento".
- Sem campos de abertura por modalidade ou categoria na tela (as datas por categoria continuam existindo no banco e no
  seed, como hoje, mas não aparecem no painel).

**Site:**
- A situação "aberta / em breve / encerrada" passa a ser calculada **no pedido**, a partir das datas (função pura em
  `src/lib/`), e não lida do cache. Assim o cache guarda as datas e a decisão é feita na hora.
- Onde hoje aparece "Em breve", aparece "Abre em 20/12 às 9h" quando houver data (cabeçalho do evento, cards e página
  da modalidade).
- Na página da modalidade e na de inscrição, um contador simples no navegador; quando chega a hora (se faltar menos de
  24 h), a página se atualiza sozinha e mostra o botão de inscrição.
- Horários sempre em `America/Sao_Paulo`, sem depender do fuso do computador de quem acessa.

### Testes
- Unidade: janela efetiva (só evento, só categoria, os dois, nenhum, instante exato), situação calculada pelas datas,
  formatação "Abre em".
- API: inscrição antes da abertura do evento é recusada; o painel salva as datas do evento; mapper expõe a janela.
- Tela: evento com abertura no futuro mostra "Abre em" e não mostra o botão; a admin define e limpa a abertura no painel.

---

## Parte 2: status do dia da prova

### Como fica

**Página pública** `/eventos/[evento]/status`:
- No topo, "Agora": a atualização mais recente.
- Abaixo, todas as atualizações do evento, da mais nova para a mais antiga, com hora, tipo (Horário, Local, Clima,
  Geral) e a modalidade quando for de uma modalidade. Filtro por modalidade (`?modalidade=`), como a galeria.
- Na página do evento (e do Festival), um aviso "Atualizações de hoje" com link para o status, só quando houver
  atualização publicada nas últimas 24 horas.
- Sem atualização: a página diz que ainda não há atualizações e mostra o horário de cada modalidade.

**Painel** (aba "Status" da área do evento, pensada para o celular):
- Formulário curto: tipo, modalidade (opcional), texto (até 500 caracteres), botão Publicar.
- Lista das atualizações publicadas com "Remover" (para corrigir um erro: remove e publica de novo).
- Quem publica: admin em qualquer modalidade e atualização geral; gestor só nas modalidades dele (atualização geral
  só admin), igual à galeria. Fora do alcance = 404.

**API e banco:**
- Tabela nova `atualizacoes_evento` (id, eventoId, modalidadeId opcional, tipo, texto, autor, data). Migration
  versionada.
- `GET /eventos/:slug/status?modalidade=` (público; evento publicado; sem modalidade inativa).
- `GET|POST /admin/eventos/:id/status` e `DELETE /admin/atualizacoes-evento/:id` (admin e gestor, com a checagem de
  alcance no serviço).
- Texto validado no DTO (1 a 500 caracteres, sem HTML: mostrado como texto puro).
- Histórico de ações: `status_publicado`, `status_removido`.
- Front: leitura com a tag `status`; publicar e remover chamam `updateTag("status")`, então a página pública mostra a
  atualização na hora.

### Testes
- API: permissões (gestor fora do alcance = 404, geral só admin), validação do texto, ordem, filtro.
- Front: funções puras (agrupamento, "Agora", aviso das últimas 24 h); ação de publicar invalida a tag.
- Tela: admin publica pelo celular e a atualização aparece na página pública.

---

## Parte 3: teste de carga

### Como fica

- Script em Node (`scripts/carga/`), **sem dependência nova** (decisão minha: o k6 não está instalado, e `fetch` com
  concorrência basta para o que se quer medir).
- Roda só contra a API de teste (banco `festival_verao_e2e`); recusa rodar se a URL do banco não terminar em `_e2e`.
- Passos:
  1. Prepara N contas confirmadas (padrão 300; configurável até 500) direto no banco de teste e uma categoria de teste
     com poucas vagas (padrão 20) e abertura daqui a alguns segundos.
  2. Faz o login de todos antes da abertura (cada conta com um `X-Forwarded-For` próprio, como no e2e).
  3. Na hora da abertura, todos mandam `POST /inscricoes` ao mesmo tempo.
  4. Confere no banco: inscrições que ocupam vaga ≤ vagas, o resto na lista de espera, nenhuma duplicada, nenhum erro
     500.
  5. Mostra tempos de resposta (mediana, p95, máximo), contagem por código HTTP e o resultado das conferências.
  6. Apaga o que criou.
- Depois de rodar, eu mostro o resultado e o que ajustar (limite de pedidos, conexões do banco, índices), cada ajuste
  numa branch própria se for preciso.

### Testes
- Testes do script (padrão de `pnpm test:scripts`): a trava do banco `_e2e` e o cálculo das estatísticas.

---

## Deixado para quem constrói

- Formato exato dos campos de data e hora no painel (desde que funcione bem no celular).
- Visual da página de status, seguindo a identidade da Prefeitura (e a do Festival nas páginas dele).
