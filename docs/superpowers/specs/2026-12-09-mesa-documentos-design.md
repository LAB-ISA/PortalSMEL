# Mesa de documentos mais rápida (Fase 2, item 15)

## Por quê
Na véspera do Festival a organização analisa centenas de documentos. Hoje cada um exige mouse: clicar no item, rolar,
clicar em Aprovar. Na mesa geral não há como ver só uma modalidade, então o gestor de uma área não consegue fazer o
lote dele de uma vez.

## O que já existia
- Prévia do arquivo na tela (imagem e PDF) e "Abrir arquivo" quando o navegador não mostra.
- Motivos de recusa prontos num seletor, com observação opcional.

## O que muda
1. **Filtro por modalidade ou projeto.** A API passa a mandar `areas: string[]` em cada `DocumentoAnaliseAdmin`:
   - na mesa de um evento: o nome da modalidade;
   - na mesa geral: "Evento · Modalidade" ou o nome do projeto da matrícula.
   Documento do perfil herda as áreas de todas as inscrições e matrículas ativas da pessoa, sem repetição. O filtro
   é feito na tela (a lista já vem inteira) e só aparece com mais de uma área. As contagens das abas respeitam o filtro.
2. **Atalhos:** A aprova, R abre a recusa (foco no motivo), Enter confirma a recusa, Esc cancela, J/K próximo/anterior.
   - Não valem com Ctrl/Cmd/Alt nem dentro de campo de texto (só o Esc), nem com a tecla segurada (sem aprovar em
     rajada).
   - Legenda visível no computador; os botões levam `aria-keyshortcuts`.
3. **Depois de decidir,** a seleção vai para o documento seguinte da lista filtrada (ou o anterior, se era o último).
4. **Motivo novo:** "Não é o documento pedido", que o plano de melhorias cita.

## Abordagens consideradas
- **Filtro na API** (`?modalidade=`): exigiria nova consulta a cada troca e não ajuda na mesa geral, que mistura
  eventos e projetos. Descartado porque a lista já vem inteira e é pequena (centenas).
- **Filtro na tela com `areas` vindas da API** (escolhido): uma consulta, troca instantânea, e o rótulo é montado
  onde se conhece o contexto (evento ou geral).
- **Extrair a área do texto de `vinculos`:** frágil (o texto mistura protocolo e categoria). Descartado.

## Fora do escopo
Aprovação em lote, desfazer, atalhos no celular.

## Testes
- Jest: `areas` na mesa do evento e na mesa geral (com matrícula e sem repetir).
- Vitest: `src/lib/mesa-documentos.ts` (atalhos, filtro, vizinho, seleção depois de decidir).
- Playwright: `e2e/mesa-documentos.spec.ts` (Skimboard e SUP, que nenhum outro teste usa).
