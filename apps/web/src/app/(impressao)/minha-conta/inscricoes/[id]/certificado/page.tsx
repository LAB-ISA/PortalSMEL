import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BotaoImprimir } from "@/components/ui/BotaoImprimir";
import { exigirUsuario } from "@/lib/api/conta";
import { buscarModalidade } from "@/lib/api/conteudo";
import { buscarMinhaInscricao } from "@/lib/api/inscricoes";

export const metadata: Metadata = { title: "Certificado de participação", robots: { index: false } };

/** Certificado de participação: uma folha por atleta, para quem teve a presença marcada no check-in. */
export default function PaginaCertificado(props: PageProps<"/minha-conta/inscricoes/[id]/certificado">) {
  return (
    <Suspense fallback={<main id="conteudo" className="min-h-dvh bg-white" aria-busy="true" />}>
      <Certificado {...props} />
    </Suspense>
  );
}

async function Certificado({ params }: PageProps<"/minha-conta/inscricoes/[id]/certificado">) {
  await connection();
  const { id } = await params;
  const { token } = await exigirUsuario();
  const i = await buscarMinhaInscricao(token, id);
  if (!i) notFound();
  const voltar = `/minha-conta/inscricoes/${i.id}`;

  if (!i.presente) {
    return (
      <main id="conteudo" className="mx-auto flex max-w-xl flex-col gap-4 p-6">
        <h1 className="text-2xl font-bold text-marinho">Certificado ainda não disponível</h1>
        <p>O certificado sai depois da prova, quando a organização marca a presença no check-in.</p>
        <Link href={voltar} className="font-bold text-azul underline">
          Voltar à inscrição
        </Link>
      </main>
    );
  }

  const m = await buscarModalidade(i.eventoSlug, i.modalidadeSlug);
  const quando = [m?.data && `em ${m.data}`, m?.local && `no local ${m.local}`].filter(Boolean).join(", ");

  return (
    <main id="conteudo" className="mx-auto flex max-w-4xl flex-col gap-6 bg-white p-6 text-tinta print:max-w-none print:p-0">
      {/* Paisagem e sem margem do navegador: cada certificado ocupa uma folha. */}
      <style>{"@page { size: A4 landscape; margin: 12mm; }"}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={voltar} className="text-sm font-bold text-azul hover:underline">
          Voltar à inscrição
        </Link>
        <BotaoImprimir rotulo="Imprimir ou salvar em PDF" />
      </div>
      <h1 className="sr-only">Certificado de participação</h1>
      {i.integrantes.map((g) => (
        <article
          key={g.id}
          aria-label={`Certificado de ${g.nome}`}
          className="flex min-h-[170mm] flex-col items-center justify-between gap-8 rounded-md border-4 border-double border-marinho p-10 text-center break-after-page print:min-h-[180mm]"
        >
          <Image src="/marca/secretaria-esporte-lazer.png" alt="Secretaria Municipal de Esporte e Lazer de Saquarema" width={1704} height={428} className="h-14 w-auto" />
          <div className="flex flex-col gap-6">
            <p className="text-sm font-bold tracking-[0.3em] text-tinta-2 uppercase">Certificado de participação</p>
            <p className="text-lg leading-relaxed sm:text-xl">
              Certificamos que <strong className="text-2xl text-marinho sm:text-3xl">{g.nome}</strong> participou do{" "}
              <strong>{i.evento}</strong>, na modalidade <strong>{i.modalidade}</strong>, categoria <strong>{i.categoria}</strong>
              {i.equipe && (
                <>
                  , pela equipe <strong>{i.equipe}</strong>
                </>
              )}
              {quando && `, ${quando}`}.
            </p>
          </div>
          <div className="flex w-full flex-wrap items-end justify-between gap-6 text-sm">
            <div className="flex min-w-60 flex-col items-center gap-1">
              <span className="w-full border-t border-tinta" />
              <span className="font-bold">Secretaria Municipal de Esporte e Lazer</span>
              <span className="text-tinta-2">Prefeitura de Saquarema</span>
            </div>
            <p className="text-xs text-tinta-2">
              Inscrição <span className="font-mono font-bold">{i.protocolo}</span>
            </p>
          </div>
        </article>
      ))}
    </main>
  );
}
