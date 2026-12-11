"use client";

import type { Genero } from "@festival-de-verao/shared-types";
import { useActionState, useEffect, useRef } from "react";
import { salvarDados } from "@/app/(site)/minha-conta/acoes";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { aplicarMascaraTelefone, mascararCpf, rotuloGenero, type DadosPessoais } from "@/lib/conta";
import { estadoInicial } from "@/lib/formulario";

const campos: { id: Exclude<keyof DadosPessoais, "genero">; rotulo: string; tipo: string; autoComplete: string; inputMode?: "tel" }[] = [
  { id: "nome", rotulo: "Nome completo", tipo: "text", autoComplete: "name" },
  { id: "telefone", rotulo: "Telefone (com DDD)", tipo: "tel", autoComplete: "tel", inputMode: "tel" },
  { id: "cidade", rotulo: "Cidade", tipo: "text", autoComplete: "address-level2" },
  { id: "bairro", rotulo: "Bairro (opcional)", tipo: "text", autoComplete: "address-level3" },
];

/** Edição dos dados pessoais. Salva em PATCH /users/me; a confirmação só aparece depois da resposta da API. */
export function FormularioDados({
  inicial,
  email,
  cpf,
  nascimento,
}: {
  inicial: DadosPessoais;
  email: string;
  cpf: string;
  nascimento: string;
}) {
  const [estado, acao, salvando] = useActionState(salvarDados, estadoInicial);
  const form = useRef<HTMLFormElement>(null);
  const erros = estado.erros ?? {};
  const valores = (estado.valores as Partial<DadosPessoais> | undefined) ?? inicial;

  // Leva o foco ao primeiro campo com erro.
  useEffect(() => {
    const primeiro = campos.find((c) => estado.erros?.[c.id]);
    if (primeiro) form.current?.querySelector<HTMLInputElement>(`#dados-${primeiro.id}`)?.focus();
  }, [estado.erros]);

  return (
    <form ref={form} action={acao} noValidate className="flex flex-col gap-6 rounded-xl border border-linha bg-white p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        {campos.map((c) => (
          <div key={c.id} className={cx("flex flex-col gap-1.5", c.id === "nome" && "sm:col-span-2")}>
            <label htmlFor={`dados-${c.id}`} className="rotulo">
              {c.rotulo}
            </label>
            <input
              id={`dados-${c.id}`}
              name={c.id}
              type={c.tipo}
              inputMode={c.inputMode}
              autoComplete={c.autoComplete}
              maxLength={c.id === "telefone" ? 15 : c.id === "bairro" ? 120 : undefined}
              className="campo"
              defaultValue={c.id === "telefone" ? aplicarMascaraTelefone(valores[c.id] ?? "") : (valores[c.id] ?? "")}
              onChange={
                c.id === "telefone"
                  ? (e) => {
                      e.currentTarget.value = aplicarMascaraTelefone(e.currentTarget.value);
                    }
                  : undefined
              }
              aria-invalid={Boolean(erros[c.id])}
              aria-describedby={erros[c.id] ? `dados-${c.id}-erro` : undefined}
            />
            {erros[c.id] && (
              <p id={`dados-${c.id}-erro`} className="text-sm font-semibold text-pink-profundo">
                {erros[c.id]}
              </p>
            )}
          </div>
        ))}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="dados-genero" className="rotulo">
            Gênero <span className="font-normal text-tinta-3">(opcional)</span>
          </label>
          <select id="dados-genero" name="genero" className="campo" defaultValue={valores.genero ?? ""}>
            <option value="">Não informar</option>
            {(Object.keys(rotuloGenero) as Genero[]).map((g) => (
              <option key={g} value={g}>
                {rotuloGenero[g]}
              </option>
            ))}
          </select>
        </div>
        {[
          { rotulo: "E-mail", valor: email },
          { rotulo: "CPF", valor: mascararCpf(cpf) },
          { rotulo: "Data de nascimento", valor: nascimento },
        ].map((f) => (
          <div key={f.rotulo} className="flex flex-col gap-1.5">
            <span className="rotulo">{f.rotulo}</span>
            <span className="flex min-h-12 items-center gap-2 break-all rounded-md bg-nevoa px-3 font-semibold text-tinta-2">
              <Icone nome="escudo" tamanho={16} className="shrink-0 text-tinta-3" /> {f.valor}
            </span>
          </div>
        ))}
      </div>
      <p className="text-sm text-tinta-3">
        E-mail, CPF e data de nascimento não podem ser alterados aqui. Se estiverem errados, fale com a Secretaria de Esporte e Lazer.
      </p>
      <div className="flex flex-wrap items-center gap-4 border-t border-linha pt-5">
        <button type="submit" disabled={salvando} className={botao("principal")}>
          {salvando ? "Salvando…" : "Salvar alterações"}
        </button>
        <p role="status" className="flex items-center gap-2 text-sm font-semibold text-verde-escuro">
          {estado.ok && !salvando && (
            <>
              <Icone nome="check" tamanho={18} /> {estado.mensagem}
            </>
          )}
        </p>
        {estado.erro && (
          <p role="alert" className="w-full text-sm font-semibold text-pink-profundo">
            {estado.erro}
          </p>
        )}
      </div>
    </form>
  );
}
