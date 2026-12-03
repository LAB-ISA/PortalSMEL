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
