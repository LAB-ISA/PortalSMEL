import type { Metadata } from "next";
import { Suspense } from "react";
import { AvisoCodigoDesligado } from "@/components/admin/AvisoCodigoDesligado";
import { BarraLateralBase } from "@/components/admin/BarraLateral";
import { MenuPainel } from "@/components/admin/MenuPainel";
import { SincronizadorDoPainel } from "@/components/admin/SincronizadorDoPainel";
import { UsuarioPainelCarregando } from "@/components/admin/UsuarioPainel";

export const metadata: Metadata = {
  title: { template: "%s · Painel da Secretaria de Esporte e Lazer", default: "Painel da Secretaria de Esporte e Lazer" },
};

export default function LayoutPainel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-nevoa lg:flex-row print:bg-white">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">
        Pular para o conteúdo
      </a>
      {/* O menu lê a sessão e a API, e o caminho das rotas dinâmicas só existe no pedido: fica dentro do Suspense. */}
      {/* Na impressão (relatórios), só o conteúdo. */}
      <div className="contents print:hidden">
        <Suspense fallback={<BarraLateralBase carregando pathname="" usuario={<UsuarioPainelCarregando />} eventos={[]} projetos={[]} />}>
          <MenuPainel />
        </Suspense>
      </div>
      <main id="conteudo" className="flex min-w-0 flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {/* Lê a sessão: fica no Suspense, como o menu. Não sai na impressão. */}
          <div className="contents print:hidden">
            <Suspense fallback={null}>
              <AvisoCodigoDesligado />
            </Suspense>
          </div>
          {children}
        </div>
      </main>
      {/* Envia os toques do Controle de Partidas guardados sem sinal e mostra o estado. Lê a sessão: no Suspense. */}
      <Suspense fallback={null}>
        <SincronizadorDoPainel />
      </Suspense>
    </div>
  );
}
