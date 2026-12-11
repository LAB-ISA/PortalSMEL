"use client";

import { useActionState, useState } from "react";
import { cancelarMatriculaAdmin } from "@/app/admin/(painel)/acoes-projetos";
import { botao } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

/**
 * Botão "Cancelar" de uma linha da tabela de matrículas. Abre um campo de motivo (obrigatório, vai no e-mail para
 * quem matriculou) e só então confirma. A vaga liberada passa para a fila na API.
 */
export function CancelarMatricula({ projetoSlug, id, protocolo }: { projetoSlug: string; id: string; protocolo: string }) {
  const [aberto, setAberto] = useState(false);
  const [estado, enviar, enviando] = useActionState(cancelarMatriculaAdmin, estadoInicial);

  if (estado.ok) return <p role="status" className="text-xs font-semibold text-verde-escuro">{estado.mensagem}</p>;
  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} className={botao("fantasma", "sm")}>
        Cancelar
      </button>
    );
  }
  return (
    <form action={enviar} className="flex min-w-60 flex-col gap-2">
      <input type="hidden" name="projeto" value={projetoSlug} />
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`motivo-${id}`} className="text-xs font-bold text-pink-profundo">
        Motivo do cancelamento de {protocolo}
      </label>
      <textarea
        id={`motivo-${id}`}
        name="motivo"
        rows={2}
        required
        minLength={5}
        maxLength={300}
        autoFocus
        defaultValue={estado.valores?.motivo}
        className="campo text-sm"
        placeholder="Vai no e-mail para quem fez a matrícula"
      />
      {estado.erro && (
        <p role="alert" className="text-xs font-semibold text-pink-profundo">
          {estado.erro}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={enviando} className={botao("perigo", "sm")}>
          {enviando ? "Cancelando…" : "Confirmar cancelamento"}
        </button>
        <button type="button" onClick={() => setAberto(false)} className={botao("fantasma", "sm")}>
          Voltar
        </button>
      </div>
    </form>
  );
}
