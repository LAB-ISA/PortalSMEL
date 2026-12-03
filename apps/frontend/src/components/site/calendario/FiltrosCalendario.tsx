"use client";

import { useRouter } from "next/navigation";

interface Props {
  mes?: number;
  modalidade?: string;
  meses: { valor: number; rotulo: string }[];
  modalidades: { valor: string; rotulo: string }[];
}

function href(mes?: string, modalidade?: string) {
  const busca = new URLSearchParams();
  if (mes) busca.set("mes", mes);
  if (modalidade) busca.set("modalidade", modalidade);
  const texto = busca.toString();
  return texto ? `/calendario?${texto}` : "/calendario";
}

/** Dois seletores (mês e modalidade). Com JavaScript filtram na hora; sem, o botão "Filtrar" envia o formulário. */
export function FiltrosCalendario({ mes, modalidade, meses, modalidades }: Props) {
  const router = useRouter();

  return (
    <form
      action="/calendario"
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onChange={(e) => {
        const dados = new FormData(e.currentTarget);
        router.push(href(String(dados.get("mes") || ""), String(dados.get("modalidade") || "")), { scroll: false });
      }}
    >
      <label className="flex flex-col gap-1.5 sm:w-56">
        <span className="text-sm font-semibold text-tinta-2">Mês</span>
        <select name="mes" defaultValue={mes ?? ""} className="campo capitalize">
          <option value="">Todos os meses</option>
          {meses.map((m) => (
            <option key={m.valor} value={m.valor}>
              {m.rotulo}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 sm:w-64">
        <span className="text-sm font-semibold text-tinta-2">Modalidade</span>
        <select name="modalidade" defaultValue={modalidade ?? ""} className="campo">
          <option value="">Todas as modalidades</option>
          {modalidades.map((m) => (
            <option key={m.valor} value={m.valor}>
              {m.rotulo}
            </option>
          ))}
        </select>
      </label>
      <noscript>
        <button type="submit" className="min-h-12 rounded-md bg-marinho px-5 font-semibold text-white">
          Filtrar
        </button>
      </noscript>
    </form>
  );
}
