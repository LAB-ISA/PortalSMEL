import type { Metadata } from "next";
import { RespostaConvite } from "@/components/site/RespostaConvite";
import { buscarCategoria, inscricaoPorId } from "@/lib/dados";

export const metadata: Metadata = { title: "Convite para equipe" };

// Exemplo fixo: convite da equipe "Remadoras da Vila" (Canoa OC6 feminino).
export default function PaginaConvite() {
  const i = inscricaoPorId("i2")!;
  const { modalidade: m, categoria: c } = buscarCategoria(i.modalidadeSlug, i.categoriaId)!;
  const membros = i.equipe?.membros ?? [];
  return (
    <div className="w-full max-w-lg self-start rounded-3xl border-2 border-tinta bg-white p-6 shadow-solida sm:mt-4 sm:p-8">
      <RespostaConvite
        capitao="Marina Costa"
        equipe={i.equipe?.nome ?? ""}
        prova={`${m.nome} · ${c.nome}`}
        data={m.data}
        local={m.local}
        confirmados={membros.filter((x) => x.situacao === "confirmado").length}
        total={membros.length}
      />
    </div>
  );
}
