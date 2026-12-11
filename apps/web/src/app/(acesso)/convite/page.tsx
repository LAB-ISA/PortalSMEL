import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RespostaConvite } from "@/components/site/RespostaConvite";
import { usuarioAtual } from "@/lib/api/conta";
import { buscarConvite } from "@/lib/api/inscricoes";
import { botao } from "@/lib/estilos";

export const metadata: Metadata = { title: "Convite para equipe", robots: { index: false } };

async function Conteudo({ searchParams }: { searchParams: PageProps<"/convite">["searchParams"] }) {
  await connection();
  const { token } = await searchParams;
  const convite = typeof token === "string" ? token : "";
  const [resumo, perfil] = await Promise.all([convite ? buscarConvite(convite) : null, usuarioAtual()]);

  return (
    <div className="w-full max-w-lg self-start rounded-3xl border-2 border-tinta bg-white p-6 shadow-solida sm:mt-4 sm:p-8">
      {!resumo || "indisponivel" in resumo ? (
        <div className="flex flex-col items-center gap-4 text-center">
          <h1 className="titulo text-4xl text-roxo">Link indisponível</h1>
          <p className="text-tinta-2">
            {resumo ? resumo.indisponivel : "Este link está incompleto."} Peça um link novo a quem fez a inscrição.
          </p>
          <Link href="/eventos" className={botao("secundario")}>
            Ver eventos
          </Link>
        </div>
      ) : (
        <RespostaConvite convite={convite} resumo={resumo} conta={perfil ? { nome: perfil.nomeCompleto, email: perfil.email } : null} />
      )}
    </div>
  );
}

export default function PaginaConvite({ searchParams }: PageProps<"/convite">) {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-lg self-start rounded-3xl border-2 border-tinta bg-white p-6 shadow-solida sm:mt-4 sm:p-8" aria-busy>
          <p className="text-tinta-3">Carregando…</p>
        </div>
      }
    >
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}
