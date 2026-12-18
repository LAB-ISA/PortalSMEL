import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { MarcaSecretaria } from "@/components/admin/MarcaSecretaria";
import { TelaoPublico } from "@/components/site/placar/TelaoPublico";
import { buscarAoVivo } from "@/lib/api/ao-vivo";
import { buscarEventoPorSlug } from "@/lib/api/conteudo";

export const metadata: Metadata = { title: "Telão", robots: { index: false } };

/** Telão público, sem login: /telao/{evento} ou /telao/{evento}/{modalidade}. */
export default function PaginaTelaoPublico(props: PageProps<"/telao/[evento]/[[...modalidade]]">) {
  return (
    <Suspense fallback={<main id="conteudo" className="min-h-dvh bg-marinho" aria-busy="true" />}>
      <Telao {...props} />
    </Suspense>
  );
}

async function Telao({ params }: PageProps<"/telao/[evento]/[[...modalidade]]">) {
  await connection();
  const { evento: slug, modalidade: partes } = await params;
  const evento = await buscarEventoPorSlug(slug);
  const modalidade = partes?.[0];
  if (!evento || (partes?.length ?? 0) > 1 || (modalidade && !evento.modalidades.some((m) => m.slug === modalidade))) notFound();
  // Se a API falhar agora, o telão abre vazio e se atualiza sozinho quando ela voltar.
  const inicial = (await buscarAoVivo(evento.slug)) ?? { categorias: [], atualizadoEm: "", versao: "" };

  return (
    <TelaoPublico eventoSlug={evento.slug} evento={`${evento.nome} ${evento.edicao}`} inicial={inicial} modalidade={modalidade}>
      <MarcaSecretaria />
    </TelaoPublico>
  );
}
