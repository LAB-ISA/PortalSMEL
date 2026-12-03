import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { GestaoListaEspera } from "@/components/admin/GestaoListaEspera";
import { categoriaPorId, listaEspera } from "@/lib/dados";

export const metadata: Metadata = { title: "Lista de espera" };

export default function PaginaListaEspera() {
  const ids = [...new Set(listaEspera.map((p) => p.categoriaId))];
  const grupos = ids.flatMap((id) => {
    const achado = categoriaPorId(id);
    if (!achado) return [];
    const { modalidade: m, categoria: c } = achado;
    return [{ categoriaId: id, prova: `${m.nome} · ${c.nome}`, vagas: c.vagas, inscritos: c.inscritos }];
  });
  return (
    <>
      <CabecalhoAdmin
        titulo="Lista de espera"
        descricao="Categorias lotadas guardam uma fila por ordem de chegada. Ao abrir vaga, chame o próximo."
      />
      <GestaoListaEspera pessoas={listaEspera} grupos={grupos} />
    </>
  );
}
