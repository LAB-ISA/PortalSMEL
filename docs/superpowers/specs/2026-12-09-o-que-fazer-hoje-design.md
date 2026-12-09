# "O que fazer hoje" na entrada do painel (Fase 1, bloco 5)

Item 5 do `docs/plano-melhorias.md`.

## Por quê
A tela inicial do painel mostra os eventos em cartões, com contadores soltos. Quem entra de manhã precisa garimpar
evento por evento para saber o que está esperando por ela. Algumas pendências têm hora para acabar: a convocação da
fila vence em 48 h e a inscrição incompleta em 7 dias, e quando vencem a vaga vai para outra pessoa.

## Objetivos
- No topo de `/admin`, uma lista "O que fazer hoje", com uma linha por tarefa e o link direto para a tela que resolve:
  - documentos esperando análise (→ Documentos do evento);
  - convocações da fila que vencem nas próximas 24 h (→ Lista de espera);
  - inscrições cujo prazo de 7 dias vence nas próximas 24 h (→ Inscrições);
  - categorias quase lotadas (→ Categorias e vagas).
- O gestor de modalidade vê só o que é das modalidades dele (a API já filtra).
- Sem nada pendente, a lista diz isso, em vez de sumir.

## Fora do escopo
Notificação por e-mail ou push das pendências; marcar tarefa como feita (a linha some quando a situação muda).

## Abordagens consideradas
1. **Ampliar `GET /admin/dashboard/pendencias-eventos` (escolhida).** A consulta já percorre modalidades, categorias
   e inscrições ativas de cada evento, com o filtro do gestor. Basta trazer `prazoEm`, `filaConfirmarAte` e o limite
   de vagas e contar.
2. Endpoint novo só para o "hoje". Duplicaria a consulta e o filtro do gestor.
3. Calcular no front a partir de `/admin/inscricoes` de cada evento. Uma chamada por evento e mais dados pessoais
   trafegando do que o necessário.

## Desenho
- `ResumoPendenciasEvento` ganha `filaVencendo` (inscrições com `filaConfirmarAte` até agora + 24 h),
  `prazosVencendo` (com `prazoEm` até agora + 24 h) e `categoriasQuaseLotadas: { categoriaId, modalidade, categoria,
  vagas, ocupadas }[]`.
- **Quase lotada:** ainda tem vaga e restam no máximo `max(2, 10% das vagas, arredondado para cima)`. Lotada não entra
  (aí o assunto é a fila, que já aparece no cartão).
- Front: função pura `tarefasDoDia(pendencias, eventos)` em `src/lib/hoje.ts` monta as linhas (texto, link, tom de
  urgência), na ordem: prazos e convocações (somem vagas se ninguém agir), documentos, categorias. A página `/admin`
  mostra a seção acima dos cartões.

## Testes
- Jest: contagem das convocações e prazos dentro e fora das 24 h e regra de quase lotada.
- Vitest: `tarefasDoDia` (textos no singular e plural, links, ordem, lista vazia).
- Playwright: a Carla vê "O que fazer hoje" com documentos para analisar (o seed de exemplo tem documentos em análise)
  e o link leva à tela de Documentos; axe.
