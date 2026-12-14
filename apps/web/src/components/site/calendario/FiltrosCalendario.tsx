"use client";

import { useRouter } from "next/navigation";

interface Props {
  /** Mês aberto na grade (AAAA-MM), mantido ao trocar a modalidade. */
  mes: string;
  /** Evento escolhido nos chips: continua escolhido ao trocar a modalidade. */
  evento?: string;
  modalidade?: string;
  /** "Só as minhas" ligado: continua ligado ao trocar a modalidade. */
  minhas?: boolean;
  opcoes: { valor: string; rotulo: string }[];
}

/** Seletor de modalidade do calendário. Com JavaScript filtra na hora; sem, o botão "Filtrar" envia o formulário. */
export function SeletorModalidade({ mes, evento, modalidade, minhas, opcoes }: Props) {
  const router = useRouter();

  return (
    <form
      action="/calendario"
      className="flex items-center gap-2"
      onChange={(e) => {
        const escolhida = String(new FormData(e.currentTarget).get("modalidade") || "");
        const busca = new URLSearchParams({ mes });
        if (evento) busca.set("evento", evento);
        if (escolhida) busca.set("modalidade", escolhida);
        if (minhas) busca.set("minhas", "1");
        router.push(`/calendario?${busca}`, { scroll: false });
      }}
    >
      <input type="hidden" name="mes" value={mes} />
      {evento && <input type="hidden" name="evento" value={evento} />}
      {minhas && <input type="hidden" name="minhas" value="1" />}
      <label htmlFor="modalidade-calendario" className="sr-only">
        Modalidade
      </label>
      <select id="modalidade-calendario" name="modalidade" defaultValue={modalidade ?? ""} className="campo min-h-10 w-auto pr-8 text-sm">
        <option value="">Todas as modalidades</option>
        {opcoes.map((m) => (
          <option key={m.valor} value={m.valor}>
            {m.rotulo}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="min-h-10 rounded-md bg-marinho px-4 text-sm font-semibold text-white">
          Filtrar
        </button>
      </noscript>
    </form>
  );
}
