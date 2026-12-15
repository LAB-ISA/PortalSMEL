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

/**
 * Host de um endereço http(s), sem usuário (`https://gov.br@golpe.com` é golpe.com) e sem porta, em minúsculas; null se
 * não for um endereço. Sem `URL` porque este pacote compila sem as bibliotecas do navegador e do Node.
 */
function partesDe(endereco: string): { https: boolean; host: string } | null {
  const m = /^(https?):\/\/([^/?#]*)/i.exec(endereco.trim());
  if (!m) return null;
  const autoridade = m[2].slice(m[2].lastIndexOf('@') + 1);
  const host = autoridade.replace(/:\d*$/, '').toLowerCase();
  if (!/^[a-z0-9.-]+$/.test(host)) return null;
  return { https: m[1].toLowerCase() === 'https', host };
}

/** Só https, e o host é um dos domínios (ou subdomínio dele). `outros`: o host do próprio site. */
export function linkConfiavel(link: string, outros: string[] = []): boolean {
  const partes = partesDe(link);
  if (!partes?.https) return false;
  return [...DOMINIOS_CONFIAVEIS_AVISO, ...outros].some((d) => partes.host === d || partes.host.endsWith(`.${d}`));
}

/** Host de um endereço (`https://portal.x.br/` → `portal.x.br`), ou null se não for um endereço. */
export function hostDe(endereco: string | undefined): string | null {
  return endereco ? (partesDe(endereco)?.host ?? null) : null;
}
