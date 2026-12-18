import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { ControlePartida } from "@/components/admin/chaveamento/ControlePartida";
import { Icone } from "@/components/ui/Icone";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarChaveamento } from "@/lib/api/chaveamento";
import { ErroApi } from "@/lib/api/cliente";

export async function generateMetadata({ params }: PageProps<"/admin/eventos/[evento]/chaveamento/[categoria]/partidas/[partida]">): Promise<Metadata> {
  await connection();
  const { evento } = await params;
  return {
    title: "Controle de Partidas",
    manifest: `/controle.webmanifest?evento=${encodeURIComponent(evento)}`,
    appleWebApp: { capable: true, title: "Partidas", statusBarStyle: "default" },
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PaginaControlePartida({ params }: PageProps<"/admin/eventos/[evento]/chaveamento/[categoria]/partidas/[partida]">) {
  const { categoria, partida } = await params;
  const { evento, token, base, nome } = await eventoDaRota(params);
  if (!UUID.test(categoria) || !/^[a-z0-9-]{1,20}$/.test(partida)) notFound();
  const { admin } = await exigirAdmin();
  const chave = await buscarChaveamento(token, categoria).catch((e: unknown) => {
    if (e instanceof ErroApi && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  });
  if (chave.eventoSlug !== evento.slug) notFound();

  return (
    <>
      <Link href={`${base}/chaveamento/partidas`} className="inline-flex min-h-10 items-center gap-1.5 self-start text-sm font-semibold text-azul hover:underline">
        <Icone nome="seta" tamanho={16} className="rotate-180" /> Todas as partidas
      </Link>
      <h1 className="sr-only">Controle da partida</h1>
      <ControlePartida key={partida} inicial={chave} partidaId={partida} evento={nome} adminId={admin.id} ehAdmin={admin.role === "ADMIN"} />
    </>
  );
}
