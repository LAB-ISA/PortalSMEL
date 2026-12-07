import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // O site virou o portal de Esporte e Lazer: os links antigos do Festival continuam funcionando.
  async redirects() {
    return [
      { source: "/modalidades", destination: "/eventos/festival-de-verao-2027", permanent: true },
      { source: "/modalidades/:slug", destination: "/eventos/festival-de-verao-2027/:slug", permanent: true },
      // O painel passou a ser separado por evento: os endereços antigos (só do Festival) levam à área do Festival.
      ...["modalidades", "categorias", "inscricoes", "documentos", "lista-de-espera", "relatorios"].flatMap((secao) => [
        { source: `/admin/${secao}`, destination: `/admin/eventos/festival-de-verao-2027/${secao}`, permanent: false },
        { source: `/admin/${secao}/:resto*`, destination: `/admin/eventos/festival-de-verao-2027/${secao}/:resto*`, permanent: false },
      ]),
      { source: "/admin/resultados", destination: "/admin", permanent: false },
      { source: "/admin/resultados/:evento", destination: "/admin/eventos/:evento/resultados", permanent: false },
    ];
  },
  partialPrefetching: true,
  // Envio de documentos passa por Server Action: limite de upload da API (MAX_UPLOAD_SIZE_BYTES, 10 MB) + 1 MB de folga
  // para o multipart. Quem passa disso é barrado antes, no navegador, com a mensagem de limite.
  experimental: {
    serverActions: { bodySizeLimit: "11mb" },
  },
  // Fotos fictícias do protótipo (picsum.photos redireciona para fastly.picsum.photos). Sair daqui com as fotos reais.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "fastly.picsum.photos" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
