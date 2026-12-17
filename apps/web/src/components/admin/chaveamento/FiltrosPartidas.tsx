"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { cx } from "@/lib/estilos";

interface Filtro {
  chave: string;
  rotulo: string;
  todas: string;
  opcoes: string[];
  atual: string | undefined;
}

/** Listas suspensas: ocupam o mesmo espaço com 3 ou com 30 opções. O filtro fica no endereço, ao lado do estado. */
export function FiltrosPartidas({ filtros }: { filtros: Filtro[] }) {
  const router = useRouter();
  const caminho = usePathname();
  const busca = useSearchParams();
  const visiveis = filtros.filter((f) => f.opcoes.length > 1 || f.atual);
  if (visiveis.length === 0) return null;

  const ir = (muda: Record<string, string>) => {
    const q = new URLSearchParams(busca);
    for (const [chave, valor] of Object.entries(muda)) {
      if (valor) q.set(chave, valor);
      else q.delete(chave);
    }
    router.push(q.size ? `${caminho}?${q}` : caminho, { scroll: false });
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      {visiveis.map((f) => (
        <label key={f.chave} className="flex flex-col gap-1 sm:w-72">
          <span className="text-sm font-semibold text-tinta-2">{f.rotulo}</span>
          <select aria-label={f.rotulo} className={cx("campo", f.atual && "border-marinho font-bold")} value={f.atual ?? ""} onChange={(e) => ir({ [f.chave]: e.target.value })}>
            <option value="">{f.todas}</option>
            {f.opcoes.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>
      ))}
      {visiveis.some((f) => f.atual) && (
        <button type="button" onClick={() => ir(Object.fromEntries(visiveis.map((f) => [f.chave, ""])))} className="min-h-11 self-start rounded-full px-3 text-sm font-semibold text-azul-escuro underline sm:self-end">
          Limpar filtros
        </button>
      )}
    </div>
  );
}
