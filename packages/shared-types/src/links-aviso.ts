/**
 * Links do aviso em massa. Um e-mail oficial com link falso (página de pagamento, de senha) é o golpe mais comum quando
 * uma conta do painel é invadida. Por isso o gestor só manda link do próprio site, da Prefeitura ou do gov.br, e a tela
 * de confirmação mostra todos os links antes de enviar.
 */
export const DOMINIOS_CONFIAVEIS_AVISO = ['saquarema.rj.gov.br', 'gov.br'];

/** Endereços http(s) do texto, sem a pontuação do fim e sem repetir (os mesmos que viram link no e-mail). */
export function linksDoTexto(texto: string): string[] {
  const achados = texto.match(/https?:\/\/[^\s<>"']+/g) ?? [];
  return [...new Set(achados.map((l) => l.replace(/[.,;:!?)\]}]+$/, '')))];
}

/** Só https, e o host é um dos domínios (ou subdomínio dele). `outros`: o host do próprio site. */
export function linkConfiavel(link: string, outros: string[] = []): boolean {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  return [...DOMINIOS_CONFIAVEIS_AVISO, ...outros].some((d) => host === d || host.endsWith(`.${d}`));
}

/** Host de um endereço (`https://portal.x.br/` → `portal.x.br`), ou null se não for um endereço. */
export function hostDe(endereco: string | undefined): string | null {
  try {
    return endereco ? new URL(endereco).hostname.toLowerCase() : null;
  } catch {
    return null;
  }
}
