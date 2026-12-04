/**
 * Instagram da Secretaria. Preenchido pela organização no painel (/admin/redes); enquanto estiver vazio, o site não
 * mostra Instagram nenhum. Quando houver API, este valor vem do servidor.
 */
export const instagramSecretaria: { usuario?: string } = { usuario: undefined };

const perfilValido = /^[A-Za-z0-9._]{1,30}$/;

/** Link do perfil, sempre no domínio do Instagram (o usuário só entra no caminho, já validado). */
export function urlInstagram(usuario: string): string {
  return `https://www.instagram.com/${usuario}/`;
}

/**
 * Lê o que a pessoa digitou: "@perfil", "perfil" ou o link instagram.com/perfil. Vazio = sem Instagram.
 * Só aceita o domínio do Instagram, para o link do site nunca apontar para outro lugar.
 */
export function lerInstagram(entrada: string): { usuario?: string } | { erro: string } {
  const texto = entrada.trim();
  if (!texto) return { usuario: undefined };

  let usuario = texto;
  if (/[/:]/.test(texto)) {
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(texto) ? texto : `https://${texto}`);
    } catch {
      return { erro: "Use o perfil do Instagram (ex.: @esporte.saquarema) ou o link instagram.com/…" };
    }
    if (!/^(www\.)?instagram\.com$/i.test(url.hostname)) {
      return { erro: "Use o perfil do Instagram (ex.: @esporte.saquarema) ou o link instagram.com/…" };
    }
    usuario = url.pathname.split("/").filter(Boolean)[0] ?? "";
  }

  usuario = usuario.replace(/^@/, "");
  if (!perfilValido.test(usuario)) return { erro: "O perfil só pode ter letras, números, ponto e sublinhado, até 30 caracteres." };
  return { usuario };
}
