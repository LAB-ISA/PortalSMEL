import type { Metadata } from "next";
import { FiltroProjetos } from "@/components/site/portal/FiltroProjetos";
import { connection } from "next/server";
import { ListaVazia } from "@/components/ui/ListaVazia";
import { TopoPagina } from "@/components/ui/Topo";
import { fotoDaPagina } from "@/lib/api/capa";
import { buscarProjetos } from "@/lib/api/conteudo";

export const metadata: Metadata = { title: "Projetos e escolinhas" };

export default async function PaginaProjetos() {
  await connection();
  const [projetos, foto] = await Promise.all([buscarProjetos(), fotoDaPagina("projetos")]);
  return (
    <>
      <TopoPagina
        titulo="Projetos e escolinhas"
        subtitulo="Atividades esportivas contínuas da Secretaria, gratuitas, com matrícula pelo portal."
        trilha={[{ href: "/", rotulo: "Início" }]}
        imagem={foto}
        onda
      />
      {projetos.length === 0 ? (
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">
          <ListaVazia titulo="Nenhum projeto com inscrições no momento." />
        </div>
      ) : (
        <FiltroProjetos projetos={projetos} />
      )}
    </>
  );
}
