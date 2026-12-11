import type { Metadata } from "next";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { GestaoAvisos } from "@/components/admin/GestaoAvisos";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { exigirAdmin } from "@/lib/api/admin";
import { listarModalidadesAdmin } from "@/lib/api/painel";
import { listarAvisos } from "@/lib/api/painel-festival";

export const metadata: Metadata = { title: "Avisos" };

export default async function PaginaAvisos({ params }: PageProps<"/admin/eventos/[evento]/avisos">) {
  const [{ evento }, { token }] = await Promise.all([eventoDaRota(params), exigirAdmin()]);
  // A API devolve só as modalidades que quem está logado pode gerir (o gestor vê só as dele).
  const [minhas, historico] = await Promise.all([listarModalidadesAdmin(token, evento.slug), listarAvisos(token, evento.slug)]);
  const permitidas = new Set(minhas.map((m) => m.id));
  const modalidades = evento.modalidades
    .filter((m) => permitidas.has(m.id))
    .map((m) => ({ id: m.id, nome: m.nome, categorias: m.categorias.map((c) => ({ id: c.id, nome: c.nome })) }));
  return (
    <>
      <CabecalhoAdmin
        titulo="Avisos aos inscritos"
        descricao="Mande um e-mail para todos os inscritos de uma modalidade ou categoria: chuva, mudança de horário ou de local. Fica registrado quem mandou e quando."
      />
      {modalidades.length ? (
        <GestaoAvisos modalidades={modalidades} historico={historico} />
      ) : (
        <SemDados titulo="Nenhuma modalidade para avisar" texto="Você só pode avisar os inscritos das modalidades que coordena." />
      )}
    </>
  );
}
