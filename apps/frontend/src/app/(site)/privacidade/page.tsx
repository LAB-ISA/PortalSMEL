import type { Metadata } from "next";
import { connection } from "next/server";
import { TextoPrivacidade } from "@/components/site/TextoPrivacidade";
import { TopoPagina } from "@/components/ui/Topo";
import { buscarPrivacidade } from "@/lib/api/privacidade";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Como o portal de Esporte e Lazer de Saquarema trata seus dados pessoais e como você exerce seus direitos (LGPD).",
};

export default async function PaginaPrivacidade() {
  await connection();
  const { diasRetencaoDocumentos } = await buscarPrivacidade();
  return (
    <>
      <TopoPagina
        titulo="Política de privacidade"
        subtitulo="Como cuidamos dos seus dados e como você exerce os seus direitos (LGPD)."
        trilha={[{ href: "/", rotulo: "Início" }]}
      />
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 pb-16 pt-6 leading-relaxed text-tinta-2 sm:px-6">
        <TextoPrivacidade nivelTitulos={2} diasRetencao={diasRetencaoDocumentos} />
        <p className="mt-4 text-sm text-tinta-3">Secretaria Municipal de Esporte e Lazer · Prefeitura de Saquarema · Atualizada em dezembro de 2026.</p>
      </div>
    </>
  );
}
