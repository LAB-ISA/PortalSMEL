import type { Metadata, Viewport } from "next";
import { Lilita_One, Poppins } from "next/font/google";
import "./globals.css";

const lilita = Lilita_One({
  variable: "--font-lilita",
  weight: "400",
  subsets: ["latin"],
});

// Provisória: substituir pela Gilroy quando a licença web for confirmada.
const poppins = Poppins({
  variable: "--font-poppins",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Festival de Verão Saquarema · Inscrições",
    template: "%s · Festival de Verão Saquarema",
  },
  description:
    "Inscrições gratuitas para as modalidades esportivas do Festival de Verão de Saquarema.",
};

export const viewport: Viewport = {
  themeColor: "#ec1270",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${lilita.variable} ${poppins.variable} h-full antialiased`}>
      {/* Extensões do navegador (ex.: ColorZilla) injetam atributos no <body> antes da hidratação. */}
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
