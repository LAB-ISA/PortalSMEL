import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // O site virou o portal de Esporte e Lazer: os links antigos do Festival continuam funcionando.
  async redirects() {
    return [
      { source: "/modalidades", destination: "/eventos/festival-de-verao-2027", permanent: true },
      { source: "/modalidades/:slug", destination: "/eventos/festival-de-verao-2027/:slug", permanent: true },
    ];
  },
  partialPrefetching: true,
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
