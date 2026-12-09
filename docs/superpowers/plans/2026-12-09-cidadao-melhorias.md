# Melhorias para quem se inscreve — plano

Spec: `docs/superpowers/specs/2026-12-09-cidadao-melhorias-design.md`. Branch `feat/cidadao-melhorias`.

1. **Item 6 (TDD):** `src/lib/minha-categoria.ts` + teste; página da modalidade lê a sessão (`usuarioAtual`,
   `buscarDependentes`) e separa as categorias.
2. **Item 7 (TDD):** `src/lib/pendencias-conta.ts` + teste; visão geral da Minha conta usa a função; âncora
   `#documentos` no detalhe da inscrição.
3. **Item 10 (TDD):** `src/lib/compartilhar.ts` + teste; `generateMetadata` de evento, modalidade e notícia;
   `app/sitemap.ts` e `app/robots.ts`.
4. **Item 11 (TDD):** `src/lib/foto-documento.ts` + teste; `src/lib/reduzir-foto.ts`; botão "Tirar foto" e redução
   em `AcoesInscricao`, `PainelDocumentos`, `InscricaoBalcao` (se mesclado; senão fica para depois) e
   `AutorizacaoResponsavel`.
5. **E2e:** `e2e/cidadao-melhorias.spec.ts`.
6. **Docs:** `CLAUDE.md` e `docs/operacao.md`. Build, testes, lint, e2e; commits, push e PR sem merge.
