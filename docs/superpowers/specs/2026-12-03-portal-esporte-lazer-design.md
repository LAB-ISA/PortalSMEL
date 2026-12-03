# Portal da Secretaria de Esporte e Lazer de Saquarema: design

Data: 03/12/2026. Escopo: front-end (`apps/frontend`). O back-end é feito por outra pessoa do time.

## Intenção

O site deixa de ser só do Festival de Verão e vira o portal da Secretaria de Esporte e Lazer de Saquarema. Todas as
inscrições em eventos esportivos da cidade e as matrículas em projetos e escolinhas passam a ser feitas nele. O
Festival de Verão 2027 vira o primeiro evento do portal.

O cidadão tem um perfil único: guarda ali os documentos pessoais uma vez só e acompanha, num lugar só, tudo em que se
inscreveu, com a situação de cada documento exigido.

## Objetivos

1. Home no formato misto: destaque do evento principal, cards de inscrições abertas, notícias e coluna de atalhos
   (inspirada no site da Prefeitura, https://www.saquarema.rj.gov.br/).
2. Eventos: lista, página de cada evento com suas modalidades e categorias, inscrição (como hoje no Festival).
3. Projetos e escolinhas com matrícula online: vagas, lista de espera e documentos, no mesmo fluxo da inscrição.
4. Notícias, calendário anual e resultados dos eventos realizados.
5. Perfil do cidadão com "Meus documentos" (pessoais, reaproveitados) e "Minhas inscrições" (eventos e matrículas
   juntos), mostrando em cada item os documentos exigidos e se foram aprovados, recusados (com motivo) ou faltam.
6. Painel admin ampliado para eventos, projetos/turmas, notícias e resultados.

## Não objetivos (agora)

- Integração com a API: o back-end está sendo feito por outra pessoa. O front segue com dados de exemplo em
  `src/lib/dados.ts`, no formato de `src/lib/tipos.ts`, que é o contrato a combinar com o back.
- Pagamento de inscrição (todos os eventos atuais são gratuitos).
- Reservas de quadras e espaços esportivos.

## Anti-objetivos (seria fracasso mesmo funcionando)

- Atrasar a abertura das inscrições do Festival de Verão (meados de dezembro de 2026; primeira prova em 09/01/2027).
- Dois fluxos diferentes para inscrição em evento e matrícula em projeto: o cidadão e a organização aprenderiam duas
  coisas.
- Obrigar o cidadão a reenviar o RG em cada inscrição.
- Portal com cara de site genérico: deve parecer da Prefeitura, e o Festival deve continuar com a cara dele.

## Restrições

- Next.js 16 com mudanças incompatíveis: ler `apps/frontend/AGENTS.md` e `node_modules/next/dist/docs/` antes de
  escrever código. Tailwind 4.
- Celular primeiro: a maior parte do acesso será pelo telefone.
- Acessibilidade: as animações já respeitam "reduzir movimento"; manter isso e o contraste nas cores novas.
- Textos em pt-BR.
- O contrato em `tipos.ts` precisa ser combinado com o responsável pelo back-end antes de virar API.

## Abordagens consideradas para a home

| | Como é | Prós | Contras |
|---|---|---|---|
| A. Igual à Prefeitura | Carrossel à esquerda, coluna de atalhos à direita, notícias abaixo | Padrão que o cidadão já conhece | Inscrições ficam escondidas atrás de atalhos; no celular a coluna cai para baixo do carrossel |
| B. Agenda primeiro | Home é o calendário com filtros | Caminho mais curto para se inscrever | Projetos, notícias e resultados ficam de lado |
| **C. Misto (escolhida)** | Destaque do evento principal, cards de inscrições abertas, depois notícias + coluna de atalhos | Familiar como o site da Prefeitura sem esconder as inscrições | Home mais longa |

O usuário escolheu a C.

## Decisões do usuário

- Portal da Secretaria de Esporte e Lazer, com eventos, projetos e escolinhas, notícias, calendário e resultados.
- Home no formato misto (C).
- Projetos e escolinhas com matrícula online.
- Identidade visual da Prefeitura/Secretaria; cada evento mantém a identidade própria na página dele.
- Perfil com documentos pessoais salvos e reaproveitados, e "Minhas inscrições" com todos os itens e a situação de cada
  documento (aprovado, recusado, faltando).
- Aprovação de documento vale por inscrição: um RG aprovado num evento aparece já enviado na inscrição seguinte, mas a
  organização daquele evento confere de novo.
- Trocar um documento pessoal no perfil atualiza as inscrições ainda em análise; as já confirmadas ficam como estão.

## Decisões minhas (para o usuário conferir)

- **Endereços:** eventos em `/eventos/[evento]`. As rotas antigas do Festival (`/modalidades/...`,
  `/inscricao/...`) redirecionam para as novas, para não quebrar links já divulgados.
- **Cores da Prefeitura:** tiradas do logo da Prefeitura que já está em `public/marca/prefeitura-saquarema.png` (azul e
  verde). As cores do Festival (rosa, roxo, ondas) passam a valer só dentro das páginas do Festival.
- **A home atual vira a página do Festival:** o topo rosa com ondas, a faixa de modalidades e o "Como funciona" saem
  da home do portal e vão para `/eventos/festival-de-verao-2027`.
- **Matrícula = inscrição:** no contrato, inscrição em evento e matrícula em projeto são o mesmo tipo de registro, com
  um campo dizendo de onde vêm. Isso dá "Minhas inscrições" única e o mesmo fluxo de documentos.

## Estrutura de páginas

Site do cidadão:

| Rota | Conteúdo |
|---|---|
| `/` | Home mista |
| `/eventos` | Lista de eventos (abertos, em breve, encerrados) |
| `/eventos/[evento]` | Página do evento, com a identidade dele, e suas modalidades |
| `/eventos/[evento]/[modalidade]` | Categorias, vagas, regras, botão de inscrição |
| `/eventos/[evento]/[modalidade]/[categoria]/inscricao` | Formulário de inscrição (o atual, adaptado) |
| `/projetos` e `/projetos/[projeto]` | Projetos e escolinhas, com turmas (dias, horário, local, idade, vagas) e matrícula |
| `/calendario` | Agenda do ano, com filtro por mês e modalidade |
| `/resultados` e `/resultados/[evento]` | Resultados por evento e categoria |
| `/noticias` e `/noticias/[noticia]` | Notícias da Secretaria |
| `/minha-conta` | Perfil: dados pessoais |
| `/minha-conta/documentos` | Meus documentos (pessoais, reaproveitados) |
| `/minha-conta/inscricoes` e `/minha-conta/inscricoes/[id]` | Minhas inscrições e o detalhe de cada uma, com documentos |

Painel admin: o que já existe (modalidades, categorias, inscrições, documentos, lista de espera, relatórios) passa a ser
por evento, e entram eventos, projetos/turmas, notícias e resultados.

### Home (misto)

```
┌──────────────────────────────────────────────┐
│ Destaque: Festival de Verão 2027  [Inscrever]│
├──────────────────────────────────────────────┤
│ Inscrições abertas  [card] [card] [card] →   │
├────────────────────────────┬─────────────────┤
│ Notícias                   │ ▸ Calendário    │
│ 3/12 ...                   │ ▸ Projetos      │
│ 2/12 ...                   │ ▸ Resultados    │
│                            │ ▸ Minha conta   │
└────────────────────────────┴─────────────────┘
```

No celular a ordem é: destaque, inscrições abertas, atalhos, notícias.

### Detalhe de uma inscrição

```
Festival de Verão 2027 · Surf Open Masc.      Em análise
  ✓ RG (do perfil)                Aprovado
  ✓ Comprovante de residência     Aprovado
  ✗ Atestado médico               Recusado: "ilegível"  [Reenviar]
  ○ Termo de responsabilidade     Falta enviar          [Enviar]
```

## Contrato de dados (proposta para `tipos.ts`)

O que muda em relação ao contrato atual:

- **`Evento`** ganha `id`, `slug`, `situacao` (aberto, em breve, encerrado), `identidade` (cores e logo próprios, opcional)
  e `modalidades`. Hoje existe um único `evento` global.
- **`Modalidade`** passa a pertencer a um evento (`eventoSlug`).
- **`Projeto`** (novo): nome, descrição, público, responsável, e `turmas`.
- **`Turma`** (nova): dias da semana, horário, local, faixa etária, vagas, inscritos, lista de espera.
- **`DocumentoExigido`** (novo): `tipo` e `origem` (`"perfil"` para documentos pessoais reaproveitados,
  `"inscricao"` para os específicos daquele evento ou projeto). Fica em categoria e turma.
- **`DocumentoPessoal`** (evolução de `DocumentoParticipante`): arquivo guardado no perfil.
- **`InscricaoParticipante`** ganha `origem` (`{ tipo: "evento", eventoSlug, modalidadeSlug, categoriaId }` ou
  `{ tipo: "projeto", projetoSlug, turmaId }`) e `documentos`: a lista do que aquela inscrição exige, cada um com
  `status` (pendente, em análise, aprovado, recusado), `motivo` e, se vier do perfil, o id do documento pessoal.
- **`Noticia`** (nova): título, data, resumo, texto, imagem.
- **`Resultado`** (novo): evento, modalidade, categoria, classificação.

## Fases

Ordem definida pelo usuário: primeiro o redesign do portal.

1. **Redesign para o portal de Esporte e Lazer:** identidade da Prefeitura/Secretaria no cabeçalho, no rodapé e na
   navegação; home mista; páginas de listagem e detalhe de eventos (com o Festival dentro, mantendo a identidade dele),
   projetos, notícias, calendário e resultados, todas com dados de exemplo; contrato de `tipos.ts` atualizado.
2. **Inscrição e matrícula nas novas rotas:** formulário de inscrição adaptado a eventos e turmas, redirecionamento das
   rotas antigas do Festival.
3. **Perfil:** Meus documentos e Minhas inscrições com a situação de cada documento.
4. **Painel admin:** eventos, projetos/turmas, notícias e resultados.

Cada fase tem plano próprio em `docs/superpowers/plans/`.

## Pendências do usuário

- **Dependentes (decidir antes da fase 3):** crianças nas escolinhas ficam como dependentes no perfil do responsável
  (sugestão), ou cada criança tem conta própria com autorização do responsável?

## Fica a critério de quem constrói

- Componentes e organização de pastas, desde que reaproveitem os componentes atuais de inscrição e documentos.
- Dados de exemplo: um segundo evento e dois ou três projetos fictícios para as telas não ficarem vazias.
- Detalhes de layout dentro do desenho acima, seguindo a identidade da Prefeitura e o contraste mínimo de acessibilidade.
