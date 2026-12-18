/**
 * Manifesto do Controle de Partidas: é o que deixa o celular "instalar" o painel como app (ícone na tela inicial, sem a
 * barra do navegador). Fica fora de /admin porque o navegador o busca sem o cookie de sessão. `?evento=` escolhe a
 * lista de partidas em que o app abre.
 */
export function GET(req: Request) {
  const evento = new URL(req.url).searchParams.get("evento") ?? "";
  const inicio = /^[a-z0-9-]{1,120}$/.test(evento) ? `/admin/eventos/${evento}/chaveamento/partidas` : "/admin";
  return Response.json(
    {
      name: "Controle de Partidas",
      short_name: "Partidas",
      description: "Controle das partidas do evento, com placar que continua funcionando sem sinal.",
      lang: "pt-BR",
      start_url: inicio,
      scope: "/admin/",
      display: "standalone",
      background_color: "#0f2f57",
      theme_color: "#0f2f57",
      icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" }],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } },
  );
}
