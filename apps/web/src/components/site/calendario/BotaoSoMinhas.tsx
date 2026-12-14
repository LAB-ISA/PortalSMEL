"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";

/** "Só as minhas": liga e desliga o filtro das provas em que a pessoa tem inscrição (fica na URL, como os outros filtros). */
export function BotaoSoMinhas({ ligado }: { ligado: boolean }) {
  const router = useRouter();
  const caminho = usePathname();
  const busca = useSearchParams();
  return (
    <button
      type="button"
      aria-pressed={ligado}
      onClick={() => {
        const nova = new URLSearchParams(busca.toString());
        if (ligado) nova.delete("minhas");
        else nova.set("minhas", "1");
        router.push(`${caminho}?${nova}`, { scroll: false });
      }}
      className={cx(
        "inline-flex min-h-10 items-center gap-2 rounded-md border px-3 text-sm font-semibold",
        ligado ? "border-marinho bg-marinho text-white" : "border-linha bg-white text-tinta hover:bg-nevoa",
      )}
    >
      <Icone nome="check" tamanho={16} traco={2.4} /> Só as minhas
    </button>
  );
}
