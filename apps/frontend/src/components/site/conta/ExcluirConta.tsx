"use client";

import { useActionState } from "react";
import { excluirConta } from "@/app/(site)/minha-conta/acoes";
import { Icone } from "@/components/ui/Icone";
import { botao } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

/** Excluir a própria conta (LGPD). Fica recolhido: é uma ação sem volta e pede a senha e uma confirmação. */
export function ExcluirConta() {
  const [estado, acao, enviando] = useActionState(excluirConta, estadoInicial);
  const erros = estado.erros ?? {};

  return (
    <details className="group rounded-xl border border-linha bg-white">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-5 py-3 font-bold text-pink-profundo sm:px-6 [&::-webkit-details-marker]:hidden">
        <Icone nome="alerta" tamanho={18} /> Excluir minha conta
      </summary>
      <form action={acao} noValidate className="flex flex-col gap-4 border-t border-linha p-5 sm:p-6">
        <p className="text-sm text-tinta-2">Ao excluir a conta, sem volta:</p>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-tinta-2">
          <li>suas inscrições e matrículas ativas são canceladas e a vaga vai para a fila;</li>
          <li>seus documentos e os dos seus dependentes são apagados, assim como os dependentes;</li>
          <li>seu nome, CPF, e-mail e telefone são removidos; ficam só números anônimos para a prestação de contas;</li>
          <li>você sai do site na hora, e pode criar uma conta nova depois.</li>
        </ul>

        <div className="flex max-w-sm flex-col gap-1.5">
          <label htmlFor="excluir-senha" className="rotulo">
            Sua senha
          </label>
          <input
            id="excluir-senha"
            name="senha"
            type="password"
            autoComplete="current-password"
            maxLength={100}
            className="campo"
            aria-invalid={Boolean(erros.senha)}
            aria-describedby={erros.senha ? "excluir-senha-erro" : undefined}
          />
          {erros.senha && (
            <p id="excluir-senha-erro" className="text-sm font-semibold text-pink-profundo">
              {erros.senha}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="excluir-confirmo" className="flex items-start gap-2 text-sm font-semibold text-tinta">
            <input id="excluir-confirmo" name="confirmo" type="checkbox" value="sim" className="mt-1 h-4 w-4 shrink-0" aria-describedby={erros.confirmo ? "excluir-confirmo-erro" : undefined} />
            Entendo que não dá para desfazer.
          </label>
          {erros.confirmo && (
            <p id="excluir-confirmo-erro" className="text-sm font-semibold text-pink-profundo">
              {erros.confirmo}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={enviando} className={botao("perigo")}>
            {enviando ? "Excluindo…" : "Excluir minha conta"}
          </button>
          {estado.erro && (
            <p role="alert" className="text-sm font-semibold text-pink-profundo">
              {estado.erro}
            </p>
          )}
        </div>
      </form>
    </details>
  );
}
