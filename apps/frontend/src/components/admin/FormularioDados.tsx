"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";

export interface CampoDados {
  id: string;
  rotulo: string;
  valor: string;
  tipo?: "texto" | "longo" | "data" | "opcoes";
  opcoes?: { valor: string; rotulo: string }[];
  ajuda?: string;
  /** Ocupa a linha inteira no computador. */
  largo?: boolean;
}

/**
 * Formulário dos dados básicos de um evento ou projeto (nome, datas, local, texto do site).
 * Protótipo: salvar confere os campos obrigatórios e avisa; a gravação entra quando a API do painel existir.
 */
export function FormularioDados({ campos, rotuloSalvar = "Salvar dados" }: { campos: CampoDados[]; rotuloSalvar?: string }) {
  const [valores, setValores] = useState(() => Object.fromEntries(campos.map((c) => [c.id, c.valor])));
  const [faltando, setFaltando] = useState<string[]>([]);
  const [aviso, setAviso] = useState("");

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const vazios = campos.filter((c) => !valores[c.id]?.trim()).map((c) => c.id);
    setFaltando(vazios);
    setAviso(vazios.length ? "" : "Dados conferidos. Vão para o site quando a gravação do painel estiver ligada.");
  }

  return (
    <form onSubmit={salvar} noValidate className="cartao grid gap-5 p-5 sm:p-6 md:grid-cols-2">
      {campos.map((c) => {
        const erro = faltando.includes(c.id);
        const comum = {
          id: c.id,
          value: valores[c.id] ?? "",
          "aria-invalid": erro || undefined,
          "aria-describedby": c.ajuda || erro ? `${c.id}-ajuda` : undefined,
          onChange: (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
            setValores((v) => ({ ...v, [c.id]: ev.target.value }));
            setFaltando((f) => f.filter((x) => x !== c.id));
            setAviso("");
          },
          className: "campo",
        };
        return (
          <div key={c.id} className={cx("flex flex-col gap-1.5", (c.largo || c.tipo === "longo") && "md:col-span-2")}>
            <label htmlFor={c.id} className="rotulo">
              {c.rotulo}
            </label>
            {c.tipo === "longo" ? (
              <textarea rows={3} {...comum} />
            ) : c.tipo === "opcoes" ? (
              <select {...comum}>
                {c.opcoes?.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.rotulo}
                  </option>
                ))}
              </select>
            ) : (
              <input type={c.tipo === "data" ? "date" : "text"} {...comum} />
            )}
            {(c.ajuda || erro) && (
              <p id={`${c.id}-ajuda`} className={cx("text-sm", erro ? "font-semibold text-pink-profundo" : "text-tinta-3")}>
                {erro ? "Preencha este campo." : c.ajuda}
              </p>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-3 border-t border-linha pt-5 md:col-span-2">
        <button type="submit" className={botao("principal")}>
          <Icone nome="check" tamanho={18} /> {rotuloSalvar}
        </button>
        <p role="status" className={cx("text-sm font-semibold", faltando.length ? "text-pink-profundo" : "text-verde-escuro", !aviso && !faltando.length && "sr-only")}>
          {faltando.length ? `Faltam ${faltando.length} ${faltando.length === 1 ? "campo" : "campos"}.` : aviso}
        </p>
      </div>
    </form>
  );
}
