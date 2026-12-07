"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";

/** Campo de texto das telas de acesso, com o erro ligado por aria-describedby. */
export function CampoAcesso({
  id,
  rotulo,
  erro,
  ajuda,
  ...input
}: { id: string; rotulo: string; erro?: string; ajuda?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const descricao = [erro && `${id}-erro`, ajuda && `${id}-ajuda`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <input id={id} name={id} className="campo" aria-invalid={Boolean(erro)} aria-describedby={descricao} {...input} />
      {ajuda && (
        <p id={`${id}-ajuda`} className="ajuda">
          {ajuda}
        </p>
      )}
      {erro && (
        <p id={`${id}-erro`} className="text-sm font-semibold text-pink-profundo">
          {erro}
        </p>
      )}
    </div>
  );
}

/** Campo de senha com o botão de mostrar/esconder. */
export function CampoSenha({
  id,
  rotulo,
  erro,
  ajuda,
  extra,
  autoComplete,
}: {
  id: string;
  rotulo: string;
  erro?: string;
  ajuda?: string;
  extra?: React.ReactNode;
  autoComplete: "current-password" | "new-password";
}) {
  const [ver, setVer] = useState(false);
  const descricao = [erro && `${id}-erro`, ajuda && `${id}-ajuda`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="rotulo">
          {rotulo}
        </label>
        {extra}
      </div>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={ver ? "text" : "password"}
          className="campo w-full pr-14"
          autoComplete={autoComplete}
          aria-invalid={Boolean(erro)}
          aria-describedby={descricao}
        />
        <button
          type="button"
          onClick={() => setVer((v) => !v)}
          aria-label={ver ? "Esconder senha" : "Mostrar senha"}
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-tinta-3 hover:bg-areia"
        >
          <Icone nome="olho" tamanho={20} />
        </button>
      </div>
      {ajuda && (
        <p id={`${id}-ajuda`} className="ajuda">
          {ajuda}
        </p>
      )}
      {erro && (
        <p id={`${id}-erro`} className="text-sm font-semibold text-pink-profundo">
          {erro}
        </p>
      )}
    </div>
  );
}

/** Aviso de erro geral do formulário (vindo da API). */
export function AvisoErro({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-md border border-pink-escuro bg-pink-claro p-3 text-sm font-semibold text-pink-profundo">
      <Icone nome="alerta" tamanho={18} className="mt-0.5 shrink-0" />
      {texto}
    </p>
  );
}

/** Aviso de sucesso. */
export function AvisoOk({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p role="status" className="flex items-start gap-2 rounded-md border border-verde bg-verde-claro p-3 text-sm font-semibold text-verde-escuro">
      <Icone nome="check" tamanho={18} className="mt-0.5 shrink-0" />
      {texto}
    </p>
  );
}
