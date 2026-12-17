import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import QRCode from "qrcode";
import { Suspense } from "react";
import { MarcaSecretaria } from "@/components/admin/MarcaSecretaria";
import { BotaoImprimir } from "@/components/ui/BotaoImprimir";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarEventoPorSlug } from "@/lib/api/conteudo";
import { origemDoSite } from "@/lib/api/origem";

export const metadata: Metadata = { title: "QR Code do placar" };

/** Cartazes para imprimir nas arenas: um do evento inteiro e um por modalidade, cada um numa folha. */
export default function PaginaQrPlacar(props: PageProps<"/admin/qr-placar/[evento]">) {
  return (
    <Suspense fallback={<main id="conteudo" className="min-h-dvh bg-white" aria-busy="true" />}>
      <Cartazes {...props} />
    </Suspense>
  );
}

async function Cartazes({ params }: PageProps<"/admin/qr-placar/[evento]">) {
  await connection();
  const [{ evento: slug }] = await Promise.all([params, exigirAdmin()]);
  const evento = await buscarEventoPorSlug(slug);
  if (!evento) notFound();
  const origem = await origemDoSite();
  const nome = `${evento.nome} ${evento.edicao}`;
  const cartazes = await Promise.all(
    [{ titulo: "Todas as modalidades", caminho: evento.slug }, ...evento.modalidades.map((m) => ({ titulo: m.nome, caminho: `${evento.slug}/${m.slug}` }))].map(async (c) => ({
      ...c,
      qr: await QRCode.toString(`${origem}/placar/${c.caminho}`, { type: "svg", margin: 1, errorCorrectionLevel: "M" }),
    })),
  );

  return (
    <main id="conteudo" className="mx-auto flex max-w-4xl flex-col gap-6 bg-white p-6 text-tinta print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/admin/eventos/${evento.slug}/chaveamento/partidas`} className="text-sm font-bold text-azul hover:underline">
          Voltar ao Controle de Partidas
        </Link>
        <BotaoImprimir rotulo="Imprimir cartazes" />
      </div>
      {cartazes.map((c) => (
        <section key={c.caminho} aria-label={c.titulo} className="flex flex-col items-center gap-5 rounded-3xl border-2 border-marinho/15 p-8 text-center break-inside-avoid break-after-page print:border-0">
          <MarcaSecretaria />
          <p className="text-lg font-semibold text-tinta-2">{nome}</p>
          <h2 className="text-4xl font-bold text-marinho">{c.titulo}</h2>
          <p className="text-2xl font-bold">Placar ao vivo no seu celular</p>
          {/* SVG gerado no servidor a partir do endereço do próprio site. */}
          <div role="img" aria-label={`QR Code do placar: ${c.titulo}`} className="w-full max-w-80" dangerouslySetInnerHTML={{ __html: c.qr }} />
          <p className="text-sm [overflow-wrap:anywhere]">
            {origem}/placar/{c.caminho}
          </p>
          <p className="text-sm print:hidden">
            <a href={`/telao/${c.caminho}`} target="_blank" rel="noopener" className="font-bold text-azul underline">
              Abrir o telão público
            </a>
          </p>
        </section>
      ))}
    </main>
  );
}
