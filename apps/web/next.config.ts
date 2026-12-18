import type { NextConfig } from "next";
import { politicaDeConteudo } from "./src/lib/csp";

const devAllowedOrigins =
  process.env.NODE_ENV === "development"
    ? process.env.DEV_ALLOWED_ORIGINS?.split(",").map((s) => s.trim()).filter(Boolean)
    : undefined;

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  poweredByHeader: false,
  // Cabeçalhos de segurança de todas as páginas. A CSP (src/lib/csp.ts) diz de onde o navegador aceita carregar cada
  // coisa. O site só pode ser aberto em moldura por ele mesmo (o painel mostra o documento num iframe da própria
  // origem); isso barra clickjacking no painel e na conta.
  async headers() {
    return [
      // O serviço do painel mora na raiz mas só age em /admin/: o navegador precisa deste aviso para aceitar o escopo.
      {
        source: "/admin-sw.js",
        headers: [
          { key: "Service-Worker-Allowed", value: "/admin/" },
          { key: "Cache-Control", value: "no-cache" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: politicaDeConteudo({ desenvolvimento: process.env.NODE_ENV === "development" }) },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
  // O site virou o portal de Esporte e Lazer: os links antigos do Festival continuam funcionando.
  async redirects() {
    return [
      { source: "/modalidades", destination: "/eventos/festival-de-verao-2027", permanent: true },
      { source: "/modalidades/:slug", destination: "/eventos/festival-de-verao-2027/:slug", permanent: true },
      // O painel passou a ser separado por evento: os endereços antigos (só do Festival) levam à área do Festival.
      // /admin/documentos agora é a mesa global (eventos, projetos e perfil).
      ...["modalidades", "categorias", "inscricoes", "lista-de-espera", "relatorios"].flatMap((secao) => [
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
    serverActions: {
      bodySizeLimit: "11mb",
      ...(devAllowedOrigins?.length ? { allowedOrigins: devAllowedOrigins } : {}),
    },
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
