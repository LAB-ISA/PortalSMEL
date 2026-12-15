import type { Metadata } from "next";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { CartaoFotoAdmin } from "@/components/admin/galeria/CartaoFotoAdmin";
import { EnvioFotos } from "@/components/admin/galeria/EnvioFotos";
import { FormularioAlbum } from "@/components/admin/galeria/FormularioAlbum";
import { exigirAdmin } from "@/lib/api/admin";
import { listarFotosAdmin, listarModalidadesAdmin } from "@/lib/api/painel";

export const metadata: Metadata = { title: "Fotos" };

/** Galeria do evento: a equipe envia as fotos escolhidas; a cobertura completa vai no link do álbum. */
export default async function PaginaFotosEventoAdmin({ params }: PageProps<"/admin/eventos/[evento]/fotos">) {
  const [{ evento }, { admin, token }] = await Promise.all([eventoDaRota(params), exigirAdmin()]);
  const [galeria, modalidadesAdmin] = await Promise.all([
    listarFotosAdmin(token, evento.id),
    listarModalidadesAdmin(token, evento.slug),
  ]);
  const ehAdmin = admin.role === "ADMIN";
  // O gestor só envia e move fotos das modalidades que coordena (a API confere de novo).
  const minhas = new Set(modalidadesAdmin.filter((m) => ehAdmin || m.coordenadorId === admin.id).map((m) => m.id));
  const modalidades = evento.modalidades.filter((m) => minhas.has(m.id)).map((m) => ({ id: m.id, nome: m.nome }));

  return (
    <>
      <CabecalhoAdmin
        titulo="Fotos"
        descricao="As fotos aparecem na página do evento, na página de fotos e nos resultados de cada modalidade. Envie as melhores (até 200 por evento) e ponha a cobertura completa no link do álbum."
      />
      {modalidades.length === 0 && !ehAdmin ? (
        <SemDados titulo="Nenhuma modalidade sua neste evento" texto="Peça à administração para ligar você a uma modalidade." />
      ) : (
        <EnvioFotos eventoId={evento.id} modalidades={modalidades} podeGeral={ehAdmin} />
      )}
      {ehAdmin && <FormularioAlbum eventoId={evento.id} albumUrl={galeria.albumUrl} />}
      <section aria-labelledby="fotos-enviadas" className="flex flex-col gap-4">
        <h2 id="fotos-enviadas" className="text-xl font-bold text-marinho">
          Fotos enviadas <span className="text-base font-normal text-tinta-3">({galeria.fotos.length})</span>
        </h2>
        {galeria.fotos.length === 0 ? (
          <SemDados titulo="Nenhuma foto ainda" texto="As fotos enviadas aparecem aqui, das mais recentes para as mais antigas." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {galeria.fotos.map((f) => (
              <CartaoFotoAdmin key={f.id} foto={f} modalidades={modalidades} podeGeral={ehAdmin} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
