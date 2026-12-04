import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Lilita_One, Public_Sans } from "next/font/google";
import "./globals.css";

// Texto do portal: Public Sans, feita para sites de governo (leitura longa, números claros).
const publicSans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin"],
});

// Letra do Festival de Verão: só na página dele (.tema-festival).
const lilita = Lilita_One({
  variable: "--font-lilita",
  weight: "400",
  subsets: ["latin"],
});

// Títulos: Barlow Condensed, a letra condensada de placar, uniforme e sinalização esportiva.
const barlow = Barlow_Condensed({
  variable: "--font-barlow",
  weight: ["500", "600", "700"],
  subsets: ["latin"],
});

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
    <html lang="pt-BR" className={`${publicSans.variable} ${barlow.variable} ${lilita.variable} h-full antialiased`}>
      {/* Extensões do navegador (ex.: ColorZilla) injetam atributos no <body> antes da hidratação. */}
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
