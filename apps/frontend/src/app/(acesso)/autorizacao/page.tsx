import type { Metadata } from "next";
import { AutorizacaoResponsavel } from "@/components/site/AutorizacaoResponsavel";
import { buscarCategoria } from "@/lib/dados";

export const metadata: Metadata = { title: "Autorização do responsável" };

// Exemplo fixo: Júlia Pires, 16 anos, equipe "Remadoras da Vila".
export default function PaginaAutorizacao() {
  const { modalidade: m, categoria: c } = buscarCategoria("canoa-oc6", "oc6-f")!;
  return (
    <div className="w-full max-w-xl self-start rounded-3xl border-2 border-tinta bg-white p-6 shadow-solida sm:mt-4 sm:p-8">
      <AutorizacaoResponsavel atleta="Júlia Pires" idade={16} prova={`${m.nome} · ${c.nome}`} equipe="Remadoras da Vila" data={m.data} local={m.local} />
    </div>
  );
}
