# ADR-0001: CSP sem nonce enquanto o site usar o cache de páginas
- Status: Aceito
- Data: 2026-12-15

## Contexto
A revisão de segurança de dezembro de 2026 apontou que a CSP do site (`apps/web/src/lib/csp.ts`) libera scripts em linha
(`'unsafe-inline'`). Se um dia aparecer uma brecha de injeção (XSS), o navegador executa o script em vez de bloquear.
A correção recomendada pelo Next é um nonce por pedido, gerado no `proxy.ts`.

## Decisão
Manter `'unsafe-inline'` em `script-src` e compensar com duas travas:
- `script-src-attr 'none'`: bloqueia script em atributo de evento (`<img onerror=...>`, `onclick="..."`), o jeito mais
  comum de injetar. Nem o Next, nem o VLibras, nem o Sienna usam atributos de evento (conferido: os dois widgets ligam
  os eventos por propriedade, como `botao.onclick = ...`).
- `src/lib/sem-html-cru.test.ts`: o teste falha se aparecer `dangerouslySetInnerHTML`, `innerHTML =`, `eval`,
  `new Function` ou `document.write` fora dos dois arquivos já conferidos (QR do comprovante e abertura animada).

## Por quê
A documentação do Next 16 (guia de Content Security Policy) diz que o nonce exige renderização dinâmica e que o Partial
Prerendering, ligado pelo `cacheComponents`, não é compatível com nonce: o esqueleto estático da página é gerado antes do
pedido e não tem como receber o nonce. Trocar exigiria desligar o `cacheComponents`, que é a base de como o site lê a
API (`'use cache'`, `cacheTag`, `updateTag`). Hoje o React escapa todo texto e não há HTML cru com dado de usuário.

## Alternativas
- Nonce no `proxy.ts` e desligar o `cacheComponents`: fecha a brecha por completo, mas muda a arquitetura do site
  inteiro e deixa todas as páginas mais lentas. Fica para quando houver motivo maior.
- Hash dos scripts: com hash, o navegador ignora o `'unsafe-inline'`, e os scripts em linha que o Next gera mudam a cada
  página (dados do React), então não dá para listar.
- SRI (experimental no Next): protege os arquivos `.js`, não os scripts em linha.

## Consequências
- Origem nova de script continua entrando só pelo `csp.ts`.
- Quem precisar de HTML cru num arquivo novo tem de justificar e incluir o arquivo na lista do teste.
- Se o projeto sair do `cacheComponents`, rever este ADR e passar para nonce.
