"use client";

import { useActionState, useState } from "react";
import { entrarAdmin } from "@/app/admin/acoes";
import { AvisoErro } from "@/components/site/acesso/CampoAcesso";
import { Icone } from "@/components/ui/Icone";
import { estadoInicial } from "@/lib/formulario";

export function FormularioLoginAdmin() {
  const [estado, acao, entrando] = useActionState(entrarAdmin, estadoInicial);
  const [verSenha, setVerSenha] = useState(false);

  return (
    <form action={acao} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-1">
        <span className="inline-flex items-center gap-2 self-start rounded-full bg-azul-claro px-3 py-1 text-xs font-bold text-azul-escuro">
          <Icone nome="escudo" tamanho={14} /> Acesso restrito
        </span>
        <h2 className="mt-2 text-3xl font-bold text-azul-escuro">Entrar no painel</h2>
        <p className="text-sm text-tinta-2">Use o e-mail cadastrado pela Secretaria de Esporte e Lazer.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="adm-email" className="rotulo">
          E-mail
        </label>
        <input id="adm-email" name="email" type="email" className="campo" autoComplete="username" inputMode="email" defaultValue={estado.email} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="adm-senha" className="rotulo">
          Senha
        </label>
        <div className="relative">
          <input id="adm-senha" name="senha" type={verSenha ? "text" : "password"} className="campo w-full pr-14" autoComplete="current-password" required />
          <button
            type="button"
            onClick={() => setVerSenha((v) => !v)}
            aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}
            className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-tinta-3 hover:bg-areia"
          >
            <Icone nome="olho" tamanho={20} />
          </button>
        </div>
      </div>
      <p className="text-sm text-tinta-2">Esqueceu a senha? Fale com a coordenação geral da Secretaria.</p>
      <AvisoErro texto={estado.erro} />
      <button type="submit" disabled={entrando} className="inline-flex min-h-14 select-none items-center justify-center gap-2 rounded-full bg-azul px-7 text-lg font-bold text-white shadow-[0_8px_20px_rgba(47,111,179,0.35)] transition hover:bg-azul-escuro active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60">
        {entrando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
