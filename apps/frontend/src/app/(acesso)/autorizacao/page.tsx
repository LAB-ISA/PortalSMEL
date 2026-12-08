import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AutorizacaoResponsavel } from "@/components/site/AutorizacaoResponsavel";
import { buscarAutorizacao } from "@/lib/api/inscricoes";

export const metadata: Metadata = { title: "Autorização do responsável", robots: { index: false } };

async function Conteudo({ searchParams }: { searchParams: PageProps<"/autorizacao">["searchParams"] }) {
  await connection();
  const { token } = await searchParams;
  const link = typeof token === "string" ? token : "";
  const resumo = link ? await buscarAutorizacao(link) : null;

  return (
    <div className="w-full max-w-xl self-start rounded-3xl border-2 border-tinta bg-white p-6 shadow-solida sm:mt-4 sm:p-8">
      {!resumo || "indisponivel" in resumo ? (
        <div className="flex flex-col items-center gap-4 text-center">
          <h1 className="titulo text-4xl text-roxo">Link indisponível</h1>
          <p className="text-tinta-2">
            {resumo ? resumo.indisponivel : "Este link está incompleto."} Se a autorização já foi feita, não precisa fazer nada. Senão, peça
            um link novo a quem fez a inscrição.
          </p>
        </div>
      ) : (
        <AutorizacaoResponsavel link={link} resumo={resumo} />
      )}
    </div>
  );
}

export default function PaginaAutorizacao({ searchParams }: PageProps<"/autorizacao">) {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-xl self-start rounded-3xl border-2 border-tinta bg-white p-6 shadow-solida sm:mt-4 sm:p-8" aria-busy>
          <p className="text-tinta-3">Carregando…</p>
        </div>
      }
    >
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}
