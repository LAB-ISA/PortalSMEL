import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PainelAoVivo } from "@/components/site/eventos/PainelAoVivo";
import { buscarAoVivo } from "@/lib/api/ao-vivo";
import { buscarEventoPorSlug } from "@/lib/api/conteudo";
import { SLUG_FESTIVAL } from "@/lib/portal";

export const metadata: Metadata = { title: "Placar ao vivo" };

/** Endereço curto do placar, o do QR Code das arenas: /placar/{evento} ou /placar/{evento}/{modalidade}. */
export default function PaginaPlacar(props: PageProps<"/placar/[evento]/[[...modalidade]]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
      <Placar {...props} />
    </Suspense>
  );
}

async function Placar({ params }: PageProps<"/placar/[evento]/[[...modalidade]]">) {
  await connection();
  const { evento: slug, modalidade: partes } = await params;
  const evento = await buscarEventoPorSlug(slug);
  const modalidade = partes?.length ? evento?.modalidades.find((m) => m.slug === partes[0]) : undefined;
  if (!evento || (partes?.length ?? 0) > 1 || (partes?.length && !modalidade)) notFound();
  const inicial = (await buscarAoVivo(evento.slug)) ?? { categorias: [], atualizadoEm: "", versao: "" };
  const nome = `${evento.nome} ${evento.edicao}`;

  return (
    <div className="pb-16">
      <header className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 pt-8 sm:px-6">
        <h1 className="text-2xl font-bold text-marinho">{modalidade ? `${modalidade.nome} · ${nome}` : nome}</h1>
        <p className="flex flex-wrap gap-x-4 text-sm font-semibold">
          <Link href={`/eventos/${evento.slug}`} className="inline-flex min-h-11 items-center text-azul underline">
            Página do evento
          </Link>
          {modalidade && (
            <Link href={`/placar/${evento.slug}`} className="inline-flex min-h-11 items-center text-azul underline">
              Todas as modalidades
            </Link>
          )}
        </p>
      </header>
      <PainelAoVivo
        eventoSlug={evento.slug}
        inicial={inicial}
        tema={evento.slug === SLUG_FESTIVAL ? "festival" : "portal"}
        modalidades={evento.modalidades.map((m) => ({ slug: m.slug, pictograma: m.pictograma, icone: m.icone }))}
        modalidade={modalidade?.slug}
        vazio="O placar aparece aqui assim que o sorteio for feito. A página se atualiza sozinha."
      />
    </div>
  );
}
