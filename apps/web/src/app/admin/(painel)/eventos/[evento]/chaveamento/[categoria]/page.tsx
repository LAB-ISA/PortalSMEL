import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { GestaoChaveamento } from "@/components/admin/chaveamento/GestaoChaveamento";
import { Icone } from "@/components/ui/Icone";
import { buscarChaveamento } from "@/lib/api/chaveamento";
import { exigirAdmin } from "@/lib/api/admin";
import { ErroApi } from "@/lib/api/cliente";

export const metadata: Metadata = { title: "Chaveamento" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PaginaChaveamento({ params }: PageProps<"/admin/eventos/[evento]/chaveamento/[categoria]">) {
  const { categoria } = await params;
  const { evento, token, base } = await eventoDaRota(params);
  if (!UUID.test(categoria)) notFound();
  const { admin } = await exigirAdmin();
  const chave = await buscarChaveamento(token, categoria).catch((e: unknown) => {
    if (e instanceof ErroApi && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  });
  // A categoria precisa ser deste evento.
  if (chave.eventoSlug !== evento.slug) notFound();

  return (
    <>
      <Link href={`${base}/chaveamento`} className="inline-flex min-h-10 items-center gap-1.5 self-start text-sm font-semibold text-azul hover:underline">
        <Icone nome="seta" tamanho={16} className="rotate-180" /> Todas as categorias
      </Link>
      <CabecalhoAdmin rotuloAcima={chave.modalidade} titulo={`Chaveamento · ${chave.categoria}`} />
      <GestaoChaveamento
        inicial={chave}
        telao={`/admin/telao/${chave.categoriaId}`}
        checkin={`${base}/check-in`}
        resultados={`${base}/resultados`}
        controle={`${base}/chaveamento/${chave.categoriaId}/partidas`}
        ehAdmin={admin.role === "ADMIN"}
      />
    </>
  );
}
