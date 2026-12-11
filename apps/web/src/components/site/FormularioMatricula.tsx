"use client";

import { useActionState, useState } from "react";
import { matricular } from "@/app/(site)/matricula/acoes";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

export interface OpcaoAluno {
  /** "eu" ou o id do dependente. */
  valor: string;
  nome: string;
  detalhe: string;
  /** Motivo de não poder (fora da faixa de idade); a opção aparece desabilitada. */
  bloqueio: string | null;
}

/** Escolha de quem vai fazer as aulas: a própria pessoa ou um dependente. A API confere tudo de novo. */
export function FormularioMatricula({
  turmaId,
  opcoes,
  lotada,
  volta,
}: {
  turmaId: string;
  opcoes: OpcaoAluno[];
  lotada: boolean;
  volta: string;
}) {
  const [estado, enviar, enviando] = useActionState(matricular, estadoInicial);
  const primeira = opcoes.find((o) => !o.bloqueio)?.valor ?? "";
  const [escolha, setEscolha] = useState(estado.valores?.aluno ?? primeira);
  const nenhuma = !primeira;

  return (
    <form action={enviar} className="flex flex-col gap-5">
      <input type="hidden" name="turmaId" value={turmaId} />
      <input type="hidden" name="volta" value={volta} />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-lg font-bold text-marinho">Quem vai fazer as aulas?</legend>
        {opcoes.map((o) => (
          <label
            key={o.valor}
            className={cx(
              "flex items-start gap-3 rounded-md border bg-white p-4",
              o.bloqueio ? "cursor-not-allowed border-linha opacity-70" : "cursor-pointer border-linha has-[:checked]:border-azul has-[:checked]:ring-2 has-[:checked]:ring-azul/30",
            )}
          >
            <input
              type="radio"
              name="aluno"
              value={o.valor}
              checked={escolha === o.valor}
              disabled={Boolean(o.bloqueio)}
              onChange={() => setEscolha(o.valor)}
              className="mt-0.5 h-5 w-5 shrink-0"
            />
            <span className="flex flex-col">
              <span className="font-bold">{o.nome}</span>
              <span className="text-sm text-tinta-3">{o.detalhe}</span>
              {o.bloqueio && <span className="text-sm font-semibold text-laranja-escuro">{o.bloqueio}</span>}
            </span>
          </label>
        ))}
      </fieldset>

      {nenhuma && (
        <p className="rounded-md border border-amarelo bg-amarelo-claro p-4 text-sm font-semibold text-amarelo-profundo">
          Ninguém da sua conta está na faixa de idade desta turma. Se for matricular um filho ou outra pessoa por quem você responde, cadastre
          antes em Minha conta, na aba Dependentes.
        </p>
      )}

      {estado.erro && (
        <p role="alert" className="flex items-start gap-2 rounded-md border border-pink-escuro bg-pink-claro p-4 text-sm font-semibold text-pink-profundo">
          <Icone nome="alerta" className="mt-0.5 shrink-0" /> {estado.erro}
        </p>
      )}

      <button type="submit" disabled={enviando || nenhuma} className={cx(botao("principal"), "self-start")}>
        <Icone nome="check" tamanho={18} /> {enviando ? "Enviando…" : lotada ? "Entrar na lista de espera" : "Confirmar matrícula"}
      </button>
    </form>
  );
}
