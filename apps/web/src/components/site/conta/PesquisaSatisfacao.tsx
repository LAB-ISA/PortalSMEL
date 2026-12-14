"use client";

import { COMENTARIO_AVALIACAO_MAX } from "@festival-de-verao/shared-types";
import { useActionState } from "react";
import { avaliarInscricao } from "@/app/(site)/minha-conta/acoes-inscricao";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";
import { ROTULO_NOTA } from "@/lib/satisfacao";

/** Nota de 1 a 5 e um comentário opcional, uma vez por inscrição. */
export function PesquisaSatisfacao({ inscricaoId }: { inscricaoId: string }) {
  const [estado, enviar, enviando] = useActionState(avaliarInscricao, estadoInicial);
  if (estado.ok) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-md border-2 border-turquesa bg-turquesa-claro p-4 text-sm font-semibold text-turquesa-profundo">
        <Icone nome="check" className="mt-0.5 shrink-0" /> {estado.mensagem}
      </p>
    );
  }
  return (
    <form action={enviar} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={inscricaoId} />
      <fieldset className="flex flex-col gap-2">
        <legend className="rotulo mb-1">Que nota você dá para a prova?</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className="flex min-h-12 min-w-24 cursor-pointer flex-col items-center justify-center rounded-md border border-marinho/20 px-3 py-1 text-sm has-[:checked]:border-marinho has-[:checked]:bg-nevoa has-[:checked]:font-bold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-azul"
            >
              <input type="radio" name="nota" value={n} required className="sr-only" />
              <span className="text-lg font-bold text-marinho">{n}</span>
              <span>{ROTULO_NOTA[n]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`comentario-${inscricaoId}`} className="rotulo">
          Quer contar mais? (opcional)
        </label>
        <textarea
          id={`comentario-${inscricaoId}`}
          name="comentario"
          rows={3}
          maxLength={COMENTARIO_AVALIACAO_MAX}
          defaultValue={estado.valores?.comentario}
          className="campo"
        />
        <p className="ajuda">O que funcionou, o que dá para melhorar. A organização lê os comentários.</p>
      </div>
      {estado.erro && (
        <p role="alert" className="flex items-start gap-2 rounded-md border-2 border-pink-escuro bg-pink-claro p-3 text-sm font-semibold text-pink-profundo">
          <Icone nome="alerta" className="mt-0.5 shrink-0" /> {estado.erro}
        </p>
      )}
      <button type="submit" disabled={enviando} className={cx(botao("principal"), "self-start")}>
        {enviando ? "Enviando…" : "Enviar resposta"}
      </button>
    </form>
  );
}
