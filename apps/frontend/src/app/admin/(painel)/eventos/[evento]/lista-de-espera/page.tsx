import type { Metadata } from "next";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { GestaoListaEspera, type ItemListaEsperaPainel } from "@/components/admin/GestaoListaEspera";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { exigirAdmin } from "@/lib/api/admin";
import { listarInscricoesPainel } from "@/lib/api/painel-festival";

export const metadata: Metadata = { title: "Lista de espera" };

export default async function PaginaListaEspera({ params }: PageProps<"/admin/eventos/[evento]/lista-de-espera">) {
  const [{ evento }, { token }] = await Promise.all([eventoDaRota(params), exigirAdmin()]);
  const naFila = await listarInscricoesPainel(token, evento.slug, { status: "LISTA_ESPERA" });

  const pessoas: ItemListaEsperaPainel[] = naFila.map((i, idx) => ({
    id: i.id,
    protocolo: i.protocolo,
    posicao: i.posicaoFilaEspera ?? idx + 1,
    atleta: i.atleta,
    email: i.email,
    equipe: i.equipe ?? undefined,
    categoriaId: i.categoriaId,
    entrouEm: new Date(i.criadaEm).toLocaleDateString("pt-BR"),
  }));

  const grupos = evento.modalidades.flatMap((m) =>
    m.categorias
      .filter((c) => pessoas.some((p) => p.categoriaId === c.id))
      .map((c) => ({ categoriaId: c.id, prova: `${m.nome} · ${c.nome}`, vagas: c.vagas, inscritos: c.inscritos })),
  );

  return (
    <>
      <CabecalhoAdmin
        titulo="Lista de espera"
        descricao="A fila segue a ordem de chegada. Ao cancelar uma inscrição, o próximo sobe automaticamente; quando houver vaga livre, você também pode convocar manualmente."
      />
      {pessoas.length ? (
        <GestaoListaEspera pessoas={pessoas} grupos={grupos} />
      ) : (
        <SemDados titulo="Ninguém na fila" texto="Quando uma categoria lotar, quem tentar se inscrever entra na fila e aparece aqui." />
      )}
    </>
  );
}
