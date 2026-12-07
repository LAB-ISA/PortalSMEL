import type { Metadata } from "next";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { GestaoListaEspera } from "@/components/admin/GestaoListaEspera";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { doEvento } from "@/lib/admin";
import { listaEspera } from "@/lib/dados";

export const metadata: Metadata = { title: "Lista de espera" };

export default async function PaginaListaEspera({ params }: PageProps<"/admin/eventos/[evento]/lista-de-espera">) {
  const { evento } = await eventoDaRota(params);
  const pessoas = doEvento(listaEspera, evento);
  const grupos = evento.modalidades.flatMap((m) =>
    m.categorias
      .filter((c) => pessoas.some((p) => p.categoriaId === c.id))
      .map((c) => ({ categoriaId: c.id, prova: `${m.nome} · ${c.nome}`, vagas: c.vagas, inscritos: c.inscritos })),
  );
  return (
    <>
      <CabecalhoAdmin
        titulo="Lista de espera"
        descricao="Categorias lotadas guardam uma fila por ordem de chegada. Ao abrir vaga, chame o próximo."
      />
      {pessoas.length ? (
        <GestaoListaEspera pessoas={pessoas} grupos={grupos} />
      ) : (
        <SemDados titulo="Ninguém na fila" texto="Quando uma categoria lotar, quem tentar se inscrever entra na fila e aparece aqui." />
      )}
    </>
  );
}
