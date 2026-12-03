"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icone } from "@/components/ui/Icone";

export function FormularioLoginAdmin() {
  const router = useRouter();
  const [verSenha, setVerSenha] = useState(false);
  const [entrando, setEntrando] = useState(false);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setEntrando(true);
        router.push("/admin");
      }}
    >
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
        <input id="adm-email" type="email" className="campo" autoComplete="username" defaultValue="carla.menezes@organizacao.exemplo" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="adm-senha" className="rotulo">
          Senha
        </label>
        <div className="relative">
          <input
            id="adm-senha"
            type={verSenha ? "text" : "password"}
            className="campo w-full pr-14"
            autoComplete="current-password"
            defaultValue="painel2027"
          />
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
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" className="h-5 w-5 accent-azul" defaultChecked /> Manter conectado
        </label>
        <a href="#" className="font-semibold text-azul hover:underline">
          Esqueci a senha
        </a>
      </div>
      <button type="submit" disabled={entrando} className="inline-flex min-h-14 select-none items-center justify-center gap-2 rounded-full bg-azul px-7 text-lg font-bold text-white shadow-[0_8px_20px_rgba(47,111,179,0.35)] transition hover:bg-azul-escuro active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60">
        {entrando ? "Entrando…" : "Entrar"}
      </button>
      <p className="ajuda text-center">Protótipo: qualquer e-mail e senha entram.</p>
    </form>
  );
}
