import type { Metadata } from "next";
import { Suspense } from "react";
import { BarraLateral } from "@/components/admin/BarraLateral";
import { UsuarioPainel, UsuarioPainelCarregando } from "@/components/admin/UsuarioPainel";
import { documentosAnalise, listaEspera } from "@/lib/dados";

export const metadata: Metadata = {
  title: { template: "%s · Painel da Secretaria de Esporte e Lazer", default: "Painel da Secretaria de Esporte e Lazer" },
};

export default function LayoutPainel({ children }: { children: React.ReactNode }) {
  // Contadores ainda fictícios até o painel ler a API (etapa 5).
  const contadores = {
    documentos: documentosAnalise.filter((d) => d.status === "em_analise").length,
    espera: listaEspera.length,
  };
  return (
    <div className="flex min-h-dvh flex-col bg-areia-2 lg:flex-row">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">
        Pular para o conteúdo
      </a>
      <BarraLateral
        usuario={
          <Suspense fallback={<UsuarioPainelCarregando />}>
            <UsuarioPainel />
          </Suspense>
        }
        contadores={contadores}
      />
      <main id="conteudo" className="flex min-w-0 flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
        <p className="mt-auto px-4 py-4 text-center text-xs text-tinta-3">Algumas telas do painel ainda usam dados de exemplo.</p>
      </main>
    </div>
  );
}
