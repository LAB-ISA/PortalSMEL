import type { Metadata } from "next";
import { FiltroProjetos } from "@/components/site/portal/FiltroProjetos";
import { TopoPagina } from "@/components/ui/Topo";
import { projetos } from "@/lib/dados";

export const metadata: Metadata = { title: "Projetos e escolinhas" };

export default function PaginaProjetos() {
  return (
    <>
      <TopoPagina
        titulo="Projetos e escolinhas"
        subtitulo="Atividades esportivas contínuas da Secretaria, gratuitas, com matrícula pelo portal."
        trilha={[{ href: "/", rotulo: "Início" }]}
        imagem="/fotos/projetos-futevolei.webp"
        onda
      />
      <FiltroProjetos projetos={projetos} />
    </>
  );
}
