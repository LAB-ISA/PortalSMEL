import { Suspense } from "react";
import { Cabecalho, CabecalhoBase } from "@/components/site/Cabecalho";
import { ContaNoCabecalho, LinkEntrar } from "@/components/site/conta/ContaNoCabecalho";
import { Rodape } from "@/components/site/Rodape";

export default function LayoutSite({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">
        Pular para o conteúdo
      </a>
      {/* O caminho das rotas dinâmicas (ex.: /eventos/[evento]) só existe no pedido: sem Suspense o build quebra. */}
      <Suspense fallback={<CabecalhoBase pathname="" conta={<LinkEntrar />} />}>
        <Cabecalho
          conta={
            <Suspense fallback={<LinkEntrar />}>
              <ContaNoCabecalho />
            </Suspense>
          }
        />
      </Suspense>
      <main id="conteudo" className="flex-1">
        {children}
      </main>
      <Rodape />
    </>
  );
}
