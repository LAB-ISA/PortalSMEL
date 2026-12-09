# Gestores de modalidade pelo painel (Fase 1, bloco 1)

Itens 4 e 12 do `docs/plano-melhorias.md`.

## Por quê
A organização não consegue cadastrar um coordenador nem dizer quem cuida de cada modalidade sem mexer no banco.
Um gestor criado hoje não enxerga nada. E o `pnpm dev` quebra sem explicação quando chega uma migration nova.

## O que muda
- **Tela Gestores** (`/admin/gestores`, só administração geral): lista com nome, e-mail, situação e modalidades;
  cadastrar (nome, e-mail, senha provisória com botão "gerar"); editar o nome; definir nova senha provisória;
  desativar e reativar. O back já tem `GET|POST|PATCH /admin/gestores`.
- **Quem cuida da modalidade**: na edição da modalidade, a administração geral escolhe o gestor (ou ninguém).
  O back já aceita `coordenadorId` no `PATCH /admin/modalidades/:id`. Uma modalidade tem um gestor só.
- **Troca de senha obrigatória no primeiro acesso** (decisão: a administração define a senha e passa ao gestor;
  convite por e-mail fica para quando o e-mail de produção estiver pronto).
  - Coluna nova `admin_users.deve_trocar_senha` (padrão falso). Fica verdadeira quando a administração cria o
    gestor ou define uma senha nova para ele.
  - Enquanto estiver verdadeira, a API recusa (403, `codigo: TROCAR_SENHA`) tudo do painel, menos
    `GET /admin/auth/me` e o novo `PATCH /admin/auth/senha`. A regra fica no `AdminJwtGuard`, não só no front.
  - `PATCH /admin/auth/senha` (`senhaAtual`, `novaSenha`, mín. 8, diferente da atual): troca, zera a obrigação,
    encerra as outras sessões (`senhaAlteradaEm`) e devolve um token novo.
  - No front, `exigirAdmin` manda para `/admin/trocar-senha` quem precisa trocar. A mesma tela serve para qualquer
    pessoa do painel trocar a própria senha (link no rodapé do menu).
- **Aviso de migrations no `pnpm dev`**: depois de garantir o MySQL, `scripts/dev-services.mjs` roda
  `prisma migrate status`; havendo migration pendente, aplica com `prisma migrate deploy` (só aplica o que está
  versionado, nunca apaga) e mostra o que aplicou. Se falhar, explica o comando a rodar e segue.

## Fora do escopo
Convite por e-mail; mais de um gestor por modalidade; gestor de projeto (turmas).

## Abordagens consideradas
- Senha definida pela administração + troca obrigatória (escolhida): funciona sem e-mail.
- Link por e-mail para o gestor criar a senha: mais seguro, mas depende do item 14.

## Testes
Jest: serviço (flag ao criar/redefinir, troca de senha), guard (bloqueio e rotas liberadas), controller.
`node --test`: script de dev com migration pendente, sem pendência e com falha.
Playwright: administração cadastra gestor e atribui modalidade; gestor entra, é levado a trocar a senha e depois
vê a modalidade.
