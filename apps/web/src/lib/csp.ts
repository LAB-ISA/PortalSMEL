/**
 * Política de segurança de conteúdo (CSP) de todas as páginas. Limita de onde o navegador aceita carregar scripts,
 * estilos, imagens e conexões. Assim, mesmo que algum texto escape do React, ele não carrega script de outro site, não
 * manda dados para fora e não envia formulário para outro endereço.
 *
 * Origens externas permitidas, e por quê:
 * - vlibras.gov.br, *.vlibras.gov.br e cdn.jsdelivr.net/gh/spbgovbr-vlibras/: o widget de Libras do governo (script,
 *   imagens, o iframe do avatar e as APIs de tradução e dicionário). O analytics que ele tenta puxar do jsdelivr
 *   (/npm/posthog-js) fica bloqueado de propósito.
 * - website-widgets.pages.dev: a fonte OpenDyslexic do menu de acessibilidade (Sienna).
 *
 * Os scripts em linha continuam permitidos ('unsafe-inline'): o Next precisa deles, e a alternativa (nonce) não convive
 * com o cache das páginas (cacheComponents): ver docs/adr/0001-csp-sem-nonce.md. Em troca, `script-src-attr 'none'`
 * bloqueia script em atributo de evento (`<img onerror=...>`, o jeito mais comum de injetar), e o teste
 * sem-html-cru.test.ts trava HTML cru, eval e new Function fora dos arquivos conferidos.
 */
export function politicaDeConteudo({ desenvolvimento }: { desenvolvimento: boolean }): string {
  // O vlibras.gov.br redireciona os arquivos do widget para o repositório oficial do governo no jsdelivr; só esse
  // caminho é liberado (o resto do jsdelivr, como o analytics que o widget tenta puxar, continua bloqueado).
  const vlibras = ["https://vlibras.gov.br", "https://cdn.jsdelivr.net/gh/spbgovbr-vlibras/"];
  const diretivas: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...vlibras, ...(desenvolvimento ? ["'unsafe-eval'"] : [])],
    "script-src-attr": ["'none'"],
    "style-src": ["'self'", "'unsafe-inline'", ...vlibras],
    "img-src": ["'self'", "data:", "blob:", ...vlibras],
    "font-src": ["'self'", "data:", ...vlibras, "https://website-widgets.pages.dev"],
    "connect-src": ["'self'", ...vlibras, "https://*.vlibras.gov.br", ...(desenvolvimento ? ["ws:", "wss:"] : [])],
    "media-src": ["'self'", "blob:", ...vlibras],
    "worker-src": ["'self'", "blob:"],
    "frame-src": ["'self'", ...vlibras],
    "frame-ancestors": ["'self'"],
    "form-action": ["'self'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
  };
  // Sem upgrade-insecure-requests: o HTTPS já é forçado pelo nginx (redirecionamento + HSTS), e a diretiva quebraria o
  // site servido em http local (testes de tela com next start).
  return Object.entries(diretivas)
    .map(([nome, valores]) => `${nome} ${valores.join(" ")}`)
    .join("; ");
}
