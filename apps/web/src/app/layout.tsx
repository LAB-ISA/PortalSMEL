import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import { Toaster } from "sonner";
import AcessibilidadeSaqua from "@/components/site/AcessibilidadeSaqua";
import "./globals.css";

// Texto e títulos do portal: Gilroy, a fonte oficial da Prefeitura de Saquarema (lâmina 9 do manual; licenciada pela Prefeitura).
const gilroy = localFont({
  variable: "--font-gilroy",
  display: "swap",
  src: [
    { path: "./fonts/gilroy/gilroy-light.woff2", weight: "300", style: "normal" },
    { path: "./fonts/gilroy/gilroy-regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/gilroy/gilroy-medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/gilroy/gilroy-bold.woff2", weight: "700", style: "normal" },
    { path: "./fonts/gilroy/gilroy-heavy.woff2", weight: "800", style: "normal" },
  ],
});

// A letra de vitrine do Festival não carrega aqui: só nas páginas que a usam.

export const metadata: Metadata = {
  title: {
    default: "Esporte e Lazer Saquarema",
    template: "%s | Esporte e Lazer Saquarema",
  },
  description: "Portal da Secretaria de Esporte e Lazer de Saquarema: eventos, projetos, escolinhas e inscrições.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${gilroy.variable} h-full antialiased`}>
      {/* Extensões do navegador (ex.: ColorZilla) injetam atributos no <body> antes da hidratação. */}
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
        <Toaster richColors />
        <Suspense fallback={null}>
          <AcessibilidadeSaqua />
        </Suspense>
      </body>
    </html>
  );
}
