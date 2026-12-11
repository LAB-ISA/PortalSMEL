import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import QRCode from "qrcode";
import { Suspense } from "react";
import { BotaoImprimir } from "@/components/ui/BotaoImprimir";
import { exigirUsuario } from "@/lib/api/conta";
import { buscarModalidade } from "@/lib/api/conteudo";
import { buscarMinhaInscricao } from "@/lib/api/inscricoes";
import { origemDoSite } from "@/lib/api/origem";
import { urlCheckin } from "@/lib/checkin";
import { formatarDataIso } from "@/lib/conta";

export const metadata: Metadata = { title: "Comprovante da inscrição", robots: { index: false } };

/** Comprovante da inscrição confirmada, para imprimir ou salvar em PDF (fora do layout do site, para sair limpo). */
export default function PaginaComprovante(props: PageProps<"/minha-conta/inscricoes/[id]/comprovante">) {
  return (
    <Suspense fallback={<main id="conteudo" className="min-h-dvh bg-white" aria-busy="true" />}>
      <Comprovante {...props} />
    </Suspense>
  );
}

async function Comprovante({ params }: PageProps<"/minha-conta/inscricoes/[id]/comprovante">) {
  await connection();
  const { id } = await params;
  const { token } = await exigirUsuario();
  const i = await buscarMinhaInscricao(token, id);
  if (!i) notFound();
  const voltar = `/minha-conta/inscricoes/${i.id}`;

  if (i.status !== "confirmada") {
    return (
      <main id="conteudo" className="mx-auto flex max-w-xl flex-col gap-4 p-6">
        <h1 className="text-2xl font-bold text-marinho">Comprovante ainda não disponível</h1>
        <p>O comprovante sai quando a inscrição {i.protocolo} estiver confirmada (documentos aprovados e vaga garantida).</p>
        <Link href={voltar} className="font-bold text-azul underline">
          Voltar à inscrição
        </Link>
      </main>
    );
  }

  const [m, origem] = await Promise.all([buscarModalidade(i.eventoSlug, i.modalidadeSlug), origemDoSite()]);
  const qr = await QRCode.toString(urlCheckin(origem, i.eventoSlug, i.protocolo), { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const dados: [string, string | undefined][] = [
    ["Modalidade", i.modalidade],
    ["Categoria", i.categoria],
    ["Equipe", i.equipe],
    ["Data", m ? [m.data, m.horario].filter(Boolean).join(" · ") : undefined],
    ["Local", m?.local],
    ["Inscrição feita em", formatarDataIso(i.criadaEm)],
  ];

  return (
    <main id="conteudo" className="mx-auto flex max-w-2xl flex-col gap-6 bg-white p-6 text-tinta print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={voltar} className="text-sm font-bold text-azul hover:underline">
          Voltar à inscrição
        </Link>
        <BotaoImprimir rotulo="Imprimir ou salvar em PDF" />
      </div>
      <article aria-labelledby="titulo-comprovante" className="flex flex-col gap-5 rounded-md border-2 border-marinho p-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-linha pb-4">
          <Image src="/marca/secretaria-esporte-lazer.png" alt="Secretaria Municipal de Esporte e Lazer de Saquarema" width={1704} height={428} className="h-10 w-auto" />
          <span className="rounded-full bg-verde-claro px-3 py-1 text-sm font-bold text-verde-escuro">Inscrição confirmada</span>
        </header>
        <div className="flex flex-col gap-1">
          <h1 id="titulo-comprovante" className="text-2xl font-bold text-marinho">
            Comprovante de inscrição
          </h1>
          <p className="text-sm text-tinta-2">Apresente na chegada da prova, com um documento com foto.</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            {dados
              .filter(([, v]) => v)
              .map(([rotulo, valor]) => (
                <div key={rotulo} className="contents">
                  <dt className="font-semibold text-tinta-2">{rotulo}</dt>
                  <dd className="font-bold">{valor}</dd>
                </div>
              ))}
            <dt className="font-semibold text-tinta-2">{i.integrantes.length > 1 ? "Atletas" : "Atleta"}</dt>
            <dd className="font-bold">
              <ul>
                {i.integrantes.map((g) => (
                  <li key={g.id}>{g.nome}</li>
                ))}
              </ul>
            </dd>
          </dl>
          <figure className="flex flex-col items-center gap-2">
            {/* SVG gerado no servidor a partir do link do check-in (sem dados pessoais além do protocolo). */}
            <div role="img" aria-label={`QR do check-in da inscrição ${i.protocolo}`} className="size-40" dangerouslySetInnerHTML={{ __html: qr }} />
            <figcaption className="text-center">
              <span className="block text-xs text-tinta-2">Protocolo</span>
              <strong className="font-mono text-lg">{i.protocolo}</strong>
            </figcaption>
          </figure>
        </div>
      </article>
    </main>
  );
}
