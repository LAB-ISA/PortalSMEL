import type { Metadata } from "next";
import { ListaModalidades } from "@/components/site/ListaModalidades";
import { TopoPagina } from "@/components/ui/Topo";
import { evento, modalidades } from "@/lib/dados";

export const metadata: Metadata = { title: "Modalidades" };

export default function PaginaModalidades() {
  return (
    <>
      <TopoPagina
        titulo="Modalidades"
        subtitulo={`${evento.nome} ${evento.edicao} · inscrições gratuitas até ${evento.inscricoesAte}.`}
        trilha={[{ href: "/", rotulo: "Início" }]}
      />
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <ListaModalidades modalidades={modalidades} />
      </div>
    </>
  );
}
