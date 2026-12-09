import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BotaoImprimir } from "@/components/ui/BotaoImprimir";
import { MarcaSecretaria } from "@/components/admin/MarcaSecretaria";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarEventoAdmin } from "@/lib/api/painel";
import { listarInscricoesPainel } from "@/lib/api/painel-festival";
import { categoriasDoCheckin } from "@/lib/checkin";

export const metadata: Metadata = { title: "Súmula de presença" };

/** Súmula para imprimir (sem o menu do painel): uma tabela por categoria, para marcar a presença à mão sem sinal. */
export default function PaginaSumula(props: PageProps<"/admin/sumula/[evento]">) {
  return (
    <Suspense fallback={<main id="conteudo" className="min-h-dvh bg-white" aria-busy="true" />}>
      <Sumula {...props} />
    </Suspense>
  );
}

async function Sumula({ params, searchParams }: PageProps<"/admin/sumula/[evento]">) {
  await connection();
  const [{ evento: slug }, busca, { token }] = await Promise.all([params, searchParams, exigirAdmin()]);
  const evento = await buscarEventoAdmin(token, slug);
  if (!evento) notFound();
  const todas = await listarInscricoesPainel(token, evento.slug, { status: "CONFIRMADA" });
  const filtro = typeof busca.categoria === "string" ? busca.categoria : "";
  const categorias = categoriasDoCheckin(todas).filter((c) => !filtro || c.id === filtro);
  const nomeEvento = `${evento.nome} ${evento.edicao}`;

  return (
    <main id="conteudo" className="mx-auto flex max-w-4xl flex-col gap-6 bg-white p-6 text-tinta print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/admin/eventos/${evento.slug}/check-in`} className="text-sm font-bold text-azul hover:underline">
          Voltar ao check-in
        </Link>
        <BotaoImprimir rotulo="Imprimir súmula" />
      </div>
      {categorias.length === 0 ? (
        <p>Nenhuma inscrição confirmada {filtro ? "nesta categoria" : "neste evento"}.</p>
      ) : (
        categorias.map((c) => {
          const linhas = todas.filter((i) => i.categoriaId === c.id);
          return (
            <section key={c.id} aria-labelledby={`sumula-${c.id}`} className="flex flex-col gap-3 break-after-page">
              <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-tinta pb-2">
                <div>
                  <MarcaSecretaria />
                  <h1 id={`sumula-${c.id}`} className="mt-2 text-xl font-bold">
                    Súmula de presença · {c.modalidade} · {c.nome}
                  </h1>
                  <p className="text-sm">{nomeEvento}</p>
                </div>
                <p className="text-sm">{c.total} inscrição(ões) confirmada(s)</p>
              </header>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="text-left">
                    <th scope="col" className="border border-tinta px-2 py-1">Nº</th>
                    <th scope="col" className="border border-tinta px-2 py-1">Protocolo</th>
                    <th scope="col" className="border border-tinta px-2 py-1">Atleta(s)</th>
                    <th scope="col" className="border border-tinta px-2 py-1">Chegou</th>
                    <th scope="col" className="border border-tinta px-2 py-1">Faltou</th>
                    <th scope="col" className="w-1/4 border border-tinta px-2 py-1">Assinatura</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((i, n) => (
                    <tr key={i.id} className="break-inside-avoid">
                      <td className="border border-tinta px-2 py-2">{n + 1}</td>
                      <td className="border border-tinta px-2 py-2 font-mono text-xs">{i.protocolo}</td>
                      <td className="border border-tinta px-2 py-2">
                        {i.equipe && <strong className="block">{i.equipe}</strong>}
                        {i.integrantes.map((m) => m.nome).join(", ")}
                      </td>
                      <td className="border border-tinta px-2 py-2 text-center">{i.presencaDia === "PRESENTE" ? "✔" : "☐"}</td>
                      <td className="border border-tinta px-2 py-2 text-center">{i.presencaDia === "FALTOU" ? "✔" : "☐"}</td>
                      <td className="border border-tinta px-2 py-2" />
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          );
        })
      )}
    </main>
  );
}
