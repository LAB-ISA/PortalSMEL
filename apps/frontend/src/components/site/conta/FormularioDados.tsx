"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { mascararCpf, validarDadosPessoais, type DadosPessoais, type ErrosDados } from "@/lib/conta";

const campos: { id: keyof DadosPessoais; rotulo: string; tipo: string; autoComplete: string; inputMode?: "tel" | "email" }[] = [
  { id: "nome", rotulo: "Nome completo", tipo: "text", autoComplete: "name" },
  { id: "email", rotulo: "E-mail", tipo: "email", autoComplete: "email", inputMode: "email" },
  { id: "telefone", rotulo: "Telefone (com DDD)", tipo: "tel", autoComplete: "tel", inputMode: "tel" },
  { id: "cidade", rotulo: "Cidade", tipo: "text", autoComplete: "address-level2" },
];

/**
 * Edição dos dados pessoais. Protótipo: valida e confirma na tela, sem enviar. Com a API, o envio entra em `salvar`
 * (PATCH /users/me) e a confirmação só aparece depois da resposta.
 */
export function FormularioDados({ inicial, cpf, nascimento }: { inicial: DadosPessoais; cpf: string; nascimento: string }) {
  const [dados, setDados] = useState(inicial);
  const [erros, setErros] = useState<ErrosDados>({});
  const [salvo, setSalvo] = useState(false);

  const mudar = (campo: keyof DadosPessoais, valor: string) => {
    setDados((d) => ({ ...d, [campo]: valor }));
    setSalvo(false);
  };

  const salvar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const encontrados = validarDadosPessoais(dados);
    setErros(encontrados);
    const primeiro = campos.find((c) => encontrados[c.id]);
    if (primeiro) {
      document.getElementById(`dados-${primeiro.id}`)?.focus();
      return;
    }
    setSalvo(true);
  };

  return (
    <form onSubmit={salvar} noValidate className="flex flex-col gap-6 rounded-xl border border-linha bg-white p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        {campos.map((c) => (
          <div key={c.id} className={cx("flex flex-col gap-1.5", c.id === "nome" && "sm:col-span-2")}>
            <label htmlFor={`dados-${c.id}`} className="rotulo">
              {c.rotulo}
            </label>
            <input
              id={`dados-${c.id}`}
              type={c.tipo}
              inputMode={c.inputMode}
              autoComplete={c.autoComplete}
              className="campo"
              value={dados[c.id]}
              onChange={(e) => mudar(c.id, e.target.value)}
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
        {[
          { rotulo: "CPF", valor: mascararCpf(cpf) },
          { rotulo: "Data de nascimento", valor: nascimento },
        ].map((f) => (
          <div key={f.rotulo} className="flex flex-col gap-1.5">
            <span className="rotulo">{f.rotulo}</span>
            <span className="flex min-h-12 items-center gap-2 rounded-md bg-nevoa px-3 font-semibold text-tinta-2">
              <Icone nome="escudo" tamanho={16} className="text-tinta-3" /> {f.valor}
            </span>
          </div>
        ))}
      </div>
      <p className="text-sm text-tinta-3">
        CPF e data de nascimento não podem ser alterados aqui. Se estiverem errados, fale com a Secretaria de Esporte e Lazer.
      </p>
      <div className="flex flex-wrap items-center gap-4 border-t border-linha pt-5">
        <button type="submit" className={botao("principal")}>
          Salvar alterações
        </button>
        <p role="status" className="flex items-center gap-2 text-sm font-semibold text-verde-escuro">
          {salvo && (
            <>
              <Icone nome="check" tamanho={18} /> Dados atualizados.
            </>
          )}
        </p>
      </div>
    </form>
  );
}
