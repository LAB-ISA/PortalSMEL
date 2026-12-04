# Minha conta: redesenho

Data: 2026-12-04. Branch: `feat/minha-conta-redesenho`.

## Por quê

O botão "Minha conta" do menu e as páginas de dentro não agradam. O pedido: a pessoa precisa **ver os dados dela**; o
resto do desenho ficou a cargo do front. Hoje não há lugar para ver/editar os dados, nem para sair da conta.

## Desenho

**Botão do menu** (`MenuConta`): avatar com a inicial + primeiro nome + seta. Ao clicar abre um menu com nome e e-mail
no topo e os atalhos Visão geral, Minhas inscrições, Meus documentos, Meus dados e Sair. Fecha com Esc, clique fora ou
ao escolher. No celular mostra só o avatar. Segue o modo "sobre a foto" da home (branco).

**Área da conta** (`/minha-conta/...`), com um layout comum:
- Topo em marinho com o perfil: avatar grande, nome, e-mail e cidade, e o botão "Nova inscrição".
- Abas: Visão geral, Inscrições, Documentos, Meus dados (a aba atual marcada; rolagem lateral no celular).

Páginas:
- **Visão geral** (`/minha-conta`): cartão "Seus dados" em destaque (nome, e-mail, CPF mascarado, nascimento,
  telefone, cidade, com link para editar), pendências, números das inscrições (total, confirmadas, em andamento) e a
  próxima prova.
- **Inscrições** (`/minha-conta/inscricoes`): a lista atual, agrupada por evento (sai da página principal).
- **Documentos** (`/minha-conta/documentos`): a página atual, sem o topo próprio.
- **Meus dados** (`/minha-conta/dados`): formulário com nome, e-mail, telefone e cidade editáveis; CPF e nascimento só
  leitura (mudança pela Secretaria). Validação em função pura testada (`src/lib/conta.ts`). Salvar é protótipo: valida
  e confirma, sem enviar (o ponto de ligação com `PATCH /users/me` fica marcado).
- **Detalhe da inscrição** (`/minha-conta/inscricoes/[id]`) fica fora das abas, como está.
- **Sair** leva para `/entrar` (sem sessão real ainda).

## Decisões

- As abas ficam num grupo de rotas `minha-conta/(abas)`, para o detalhe da inscrição manter o topo próprio.
- CPF aparece mascarado (`123.***.***-00`) na visão geral: dado sensível na tela.
- Sem dependência nova; validação por função pura, como em `fotos.ts`.
