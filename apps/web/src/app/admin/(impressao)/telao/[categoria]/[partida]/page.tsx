import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { MarcaSecretaria } from "@/components/admin/MarcaSecretaria";
import { TelaoPartida } from "@/components/admin/chaveamento/TelaoPartida";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarChaveamento } from "@/lib/api/chaveamento";
import { ErroApi } from "@/lib/api/cliente";
import { listarEventosAdmin } from "@/lib/api/painel";

export const metadata: Metadata = { title: "Telão da partida" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Telão de uma partida: só o placar, para TV ou projetor. Atualiza sozinho e não tem nenhum controle do jogo. */
export default function PaginaTelaoPartida(props: PageProps<"/admin/telao/[categoria]/[partida]">) {
  return (
    <Suspense fallback={<main id="conteudo" className="min-h-dvh bg-marinho" aria-busy="true" />}>
      <Telao {...props} />
    </Suspense>
  );
}

async function Telao({ params }: PageProps<"/admin/telao/[categoria]/[partida]">) {
  await connection();
  const [{ categoria, partida }, { token }] = await Promise.all([params, exigirAdmin()]);
  if (!UUID.test(categoria) || !/^[a-z0-9-]{1,20}$/.test(partida)) notFound();
  const chave = await buscarChaveamento(token, categoria).catch((e: unknown) => {
    if (e instanceof ErroApi && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  });
  const evento = (await listarEventosAdmin(token)).find((e) => e.slug === chave.eventoSlug);

  return (
    <TelaoPartida inicial={chave} partidaId={partida} evento={evento ? `${evento.nome} ${evento.edicao}` : ""}>
      <MarcaSecretaria />
    </TelaoPartida>
  );
}
