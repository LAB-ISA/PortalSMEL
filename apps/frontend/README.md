# Festival de Verão Saquarema · Front-end

Primeiro protótipo visual da plataforma de inscrições esportivas do Festival de Verão Saquarema 2027.

Esta etapa mostra só a cara do produto: **não tem back-end, banco de dados, autenticação real nem integração com API**. Todas as telas usam dados fictícios e nenhuma ação é gravada.

## Como rodar

Precisa do Node.js 20 ou mais novo e do pnpm. Este app faz parte do monorepo: rode os comandos a partir da raiz
(veja o README principal) ou só o front com:

```bash
pnpm install
pnpm --filter frontend dev
```

Depois abra http://localhost:3000.

Outros comandos:

| Comando | O que faz |
| --- | --- |
| `pnpm --filter frontend build` | Gera a versão de produção |
| `pnpm --filter frontend start` | Sobe a versão de produção gerada |
| `pnpm --filter frontend lint` | Confere o código com o ESLint |

## Tecnologias

- Next.js (App Router) com React e TypeScript
- Tailwind CSS 4, com as cores da identidade em `src/app/globals.css`
- Fontes: Lilita One nos títulos e Poppins nos textos (provisória até a licença da Gilroy ser confirmada)
- Gráficos em SVG próprio, sem biblioteca

## Telas

### Site do participante

| Rota | Tela |
| --- | --- |
| `/` | Página inicial |
| `/modalidades` | Lista de modalidades com filtro por formato e busca |
| `/modalidades/[slug]` | Modalidade com categorias, vagas e documentos exigidos |
| `/inscricao/[slug]/[categoria]` | Formulário de inscrição, muda conforme o formato (individual, dupla, equipe) e vira lista de espera quando a categoria lota |
| `/minha-conta` | Acompanhamento das inscrições e pendências |
| `/minha-conta/inscricoes/[id]` | Detalhe da inscrição: andamento, equipe, documentos e QR code |
| `/minha-conta/documentos` | Envio e reenvio de documentos |
| `/entrar` | Entrar e criar conta (com confirmação por e-mail) |
| `/convite` | Atleta aceitando o convite do capitão |
| `/autorizacao` | Responsável autorizando um atleta menor de idade |

### Administração

| Rota | Tela |
| --- | --- |
| `/admin/login` | Login da organização |
| `/admin` | Painel com indicadores, gráfico diário, ocupação e pendências |
| `/admin/modalidades` | Gerenciamento de modalidades |
| `/admin/modalidades/nova` e `/admin/modalidades/[slug]` | Cadastro e edição, com prévia do card |
| `/admin/categorias/[slug]` | Categorias, limite de vagas e lista de espera |
| `/admin/inscricoes` | Busca, filtros, tabela (cards no celular) e detalhe |
| `/admin/documentos` | Análise com aprovar ou recusar com motivo |
| `/admin/lista-de-espera` | Fila por categoria lotada, chamar o próximo |
| `/admin/relatorios` | Gráficos com visão em tabela e exportação (fictícia) |

## Onde mexer

```
src/
  app/
    (site)/        páginas do participante, com cabeçalho e rodapé
    (acesso)/      entrar, convite e autorização
    admin/
      login/       login da organização
      (painel)/    páginas com a barra lateral do painel
  components/
    site/          componentes do site do participante
    admin/         componentes do painel (gráficos, tabelas, formulários)
    ui/            ícones, selos de status, topo das páginas
  lib/
    tipos.ts       tipos do domínio, proposta de contrato para a API
    dados.ts       dados fictícios e funções de busca
    estilos.ts     botões, cores por modalidade e status
```

Quando o back-end existir, as funções de `src/lib/dados.ts` serão trocadas por chamadas à API. Os tipos em `src/lib/tipos.ts` servem de ponto de partida para combinar esse contrato.
