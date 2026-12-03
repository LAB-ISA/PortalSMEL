"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";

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
        <span className="inline-flex items-center gap-2 self-start rounded-full bg-roxo-claro px-3 py-1 text-xs font-bold text-roxo">
          <Icone nome="escudo" tamanho={14} /> Acesso restrito
        </span>
        <h2 className="titulo mt-2 text-4xl text-roxo">Entrar no painel</h2>
        <p className="text-sm text-tinta-2">Use o e-mail cadastrado pela coordenação do festival.</p>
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
          <input type="checkbox" className="h-5 w-5 accent-pink-escuro" defaultChecked /> Manter conectado
        </label>
        <a href="#" className="font-semibold text-pink-escuro hover:underline">
          Esqueci a senha
        </a>
      </div>
      <button type="submit" disabled={entrando} className={cx(botao("principal", "lg"))}>
        {entrando ? "Entrando…" : "Entrar"}
      </button>
      <p className="ajuda text-center">Protótipo: qualquer e-mail e senha entram.</p>
    </form>
  );
}
