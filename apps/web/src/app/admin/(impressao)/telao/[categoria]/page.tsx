import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { MarcaSecretaria } from "@/components/admin/MarcaSecretaria";
import { TelaoChave } from "@/components/admin/chaveamento/TelaoChave";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarChaveamento } from "@/lib/api/chaveamento";
import { ErroApi } from "@/lib/api/cliente";
import { listarEventosAdmin } from "@/lib/api/painel";

export const metadata: Metadata = { title: "Modo telão" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Modo telão: a chave em tela cheia, com os jogos de agora em destaque e nenhum controle do painel. */
export default function PaginaTelao(props: PageProps<"/admin/telao/[categoria]">) {
  return (
    <Suspense fallback={<main id="conteudo" className="min-h-dvh bg-marinho" aria-busy="true" />}>
      <Telao {...props} />
    </Suspense>
  );
}

async function Telao({ params }: PageProps<"/admin/telao/[categoria]">) {
  await connection();
  const [{ categoria }, { token }] = await Promise.all([params, exigirAdmin()]);
  if (!UUID.test(categoria)) notFound();
  const chave = await buscarChaveamento(token, categoria).catch((e: unknown) => {
    if (e instanceof ErroApi && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  });
  const evento = (await listarEventosAdmin(token)).find((e) => e.slug === chave.eventoSlug);

  return (
    <TelaoChave inicial={chave} evento={evento ? `${evento.nome} ${evento.edicao}` : ""}>
      <MarcaSecretaria />
    </TelaoChave>
  );
}
