"use client";

import { useActionState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

export interface CampoDados {
  id: string;
  rotulo: string;
  valor: string;
  /** "leitura": só mostra o valor (é calculado ou definido pela equipe do site). */
  tipo?: "texto" | "longo" | "data" | "dataHora" | "leitura";
  ajuda?: string;
  /** Ocupa a linha inteira no computador. */
  largo?: boolean;
  /** Pode ficar vazio. */
  opcional?: boolean;
}

type Acao = (estado: EstadoFormulario, form: FormData) => Promise<EstadoFormulario>;

/**
 * Formulário dos dados básicos de um evento ou projeto (nome, datas, local, texto do site). Envia para a Server
 * Action `acao`; `ocultos` vão junto (ex.: o id do evento).
 */
export function FormularioDados({
  campos,
  acao,
  ocultos,
  rotuloSalvar = "Salvar dados",
}: {
  campos: CampoDados[];
  acao: Acao;
  ocultos: Record<string, string>;
  rotuloSalvar?: string;
}) {
  const [estado, enviar, enviando] = useActionState(acao, estadoInicial);

  return (
    <form action={enviar} className="cartao grid gap-5 p-5 sm:p-6 md:grid-cols-2">
      {Object.entries(ocultos).map(([nome, valor]) => (
        <input key={nome} type="hidden" name={nome} value={valor} />
      ))}
      {campos.map((c) => {
        const valor = estado.valores?.[c.id] ?? c.valor;
        const largo = c.largo || c.tipo === "longo";
        if (c.tipo === "leitura") {
          return (
            <div key={c.id} className={cx("flex flex-col gap-1.5", largo && "md:col-span-2")}>
              <span className="rotulo">{c.rotulo}</span>
              <span className="flex min-h-12 items-center rounded-xl bg-nevoa px-4 text-tinta">{c.valor || "—"}</span>
              {c.ajuda && <p className="text-sm text-tinta-3">{c.ajuda}</p>}
            </div>
          );
        }
        const comum = {
          id: c.id,
          name: c.id,
          // A chave muda quando o servidor devolve outro valor, para o campo não controlado mostrar o novo.
          defaultValue: valor,
          required: !c.opcional,
          "aria-describedby": c.ajuda ? `${c.id}-ajuda` : undefined,
          className: "campo",
        };
        return (
          <div key={c.id} className={cx("flex flex-col gap-1.5", largo && "md:col-span-2")}>
            <label htmlFor={c.id} className="rotulo">
              {c.rotulo}
            </label>
            {c.tipo === "longo" ? (
              <textarea key={valor} rows={3} {...comum} />
            ) : (
              <input key={valor} type={c.tipo === "data" ? "date" : c.tipo === "dataHora" ? "datetime-local" : "text"} {...comum} />
            )}
            {c.ajuda && (
              <p id={`${c.id}-ajuda`} className="text-sm text-tinta-3">
                {c.ajuda}
              </p>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-3 border-t border-linha pt-5 md:col-span-2">
        <button type="submit" disabled={enviando} className={botao("principal")}>
          <Icone nome="check" tamanho={18} /> {enviando ? "Salvando…" : rotuloSalvar}
        </button>
        <p role="status" className={cx("text-sm font-semibold", estado.erro ? "text-pink-profundo" : "text-verde-escuro", !estado.erro && !estado.mensagem && "sr-only")}>
          {estado.erro ?? estado.mensagem}
        </p>
      </div>
    </form>
  );
}
