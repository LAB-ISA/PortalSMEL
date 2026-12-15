"use client";

import { useActionState } from "react";
import { trocarSenhaAdmin } from "@/app/admin/acoes";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";
import { MINIMO_SENHA } from "@/lib/senha";

const CAMPOS = [
  { nome: "senhaAtual", rotulo: "Senha atual", ajuda: "A senha provisória que você recebeu, ou a que usa hoje.", auto: "current-password" },
  { nome: "novaSenha", rotulo: "Senha nova", ajuda: `Pelo menos ${MINIMO_SENHA} caracteres, com letras e números.`, auto: "new-password" },
  { nome: "confirmacao", rotulo: "Repita a senha nova", ajuda: undefined, auto: "new-password" },
] as const;

export function FormularioTrocarSenha() {
  const [estado, enviar, enviando] = useActionState(trocarSenhaAdmin, estadoInicial);
  const erros = estado.erros ?? {};
  return (
    <form action={enviar} className="flex flex-col gap-4" noValidate>
      {CAMPOS.map((c) => {
        const erro = erros[c.nome];
        const idAjuda = `${c.nome}-ajuda`;
        const idErro = `${c.nome}-erro`;
        return (
          <div key={c.nome} className="flex flex-col gap-1.5">
            <label htmlFor={c.nome} className="rotulo">
              {c.rotulo}
            </label>
            <input
              id={c.nome}
              name={c.nome}
              type="password"
              autoComplete={c.auto}
              required
              maxLength={100}
              className="campo"
              aria-invalid={erro ? true : undefined}
              aria-describedby={[c.ajuda ? idAjuda : "", erro ? idErro : ""].filter(Boolean).join(" ") || undefined}
            />
            {c.ajuda && (
              <p id={idAjuda} className="ajuda">
                {c.ajuda}
              </p>
            )}
            {erro && (
              <p id={idErro} className="text-sm font-semibold text-pink-profundo">
                {erro}
              </p>
            )}
          </div>
        );
      })}
      {estado.erro && (
        <p role="alert" className="flex items-center gap-2 rounded-xl border-2 border-pink-escuro bg-pink-claro p-3 text-sm font-semibold text-pink-profundo">
          <Icone nome="alerta" /> {estado.erro}
        </p>
      )}
      <button type="submit" disabled={enviando} className={cx(botao("principal"), "self-start")}>
        <Icone nome="check" tamanho={18} /> {enviando ? "Salvando…" : "Salvar a senha nova"}
      </button>
    </form>
  );
}
