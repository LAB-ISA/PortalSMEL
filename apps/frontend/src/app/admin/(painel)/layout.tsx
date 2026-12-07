import type { Metadata } from "next";
import { BarraLateral, type AreaMenu } from "@/components/admin/BarraLateral";
import { doEvento } from "@/lib/admin";
import { administrador, documentosAnalise, eventos, listaEspera, projetos } from "@/lib/dados";
import { ordenarEventos } from "@/lib/portal";

export const metadata: Metadata = {
  title: { template: "%s · Painel da Secretaria de Esporte e Lazer", default: "Painel da Secretaria de Esporte e Lazer" },
};

export default function LayoutPainel({ children }: { children: React.ReactNode }) {
  // O menu muda conforme o evento ou projeto aberto; aqui vão os nomes e os contadores de cada um.
  const menuEventos: AreaMenu[] = ordenarEventos(eventos).map((e) => ({
    slug: e.slug,
    nome: `${e.nome} ${e.edicao}`,
    cor: e.identidade?.corPrincipal,
    contadores: {
      documentos: doEvento(documentosAnalise, e).filter((d) => d.status === "em_analise").length,
      espera: doEvento(listaEspera, e).length,
    },
  }));
  const menuProjetos: AreaMenu[] = projetos.map((p) => ({ slug: p.slug, nome: p.nome }));

  return (
    <div className="flex min-h-dvh flex-col bg-nevoa lg:flex-row">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">
        Pular para o conteúdo
      </a>
      <BarraLateral usuario={administrador} eventos={menuEventos} projetos={menuProjetos} />
      <main id="conteudo" className="flex min-w-0 flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
        <p className="mt-auto px-4 py-4 text-center text-xs text-tinta-3">Protótipo visual com dados fictícios. Nenhuma ação é gravada.</p>
      </main>
    </div>
  );
}
