"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { sairAdmin, sairDeTodosAdmin } from "@/app/admin/acoes";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { UsuarioBarra } from "@/lib/painel-usuario";

const item = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-tinta hover:bg-nevoa";

/**
 * Pessoa logada no pé da barra lateral. O botão (avatar, nome e papel) abre, para cima, os atalhos que antes
 * ocupavam o rodapé: ver o site, trocar a senha e sair. Fecha com Esc (o foco volta ao botão) ou clique fora.
 */
export function MenuUsuarioPainel({ usuario: u }: { usuario: UsuarioBarra }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        botao.current?.focus();
      }
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  return (
    <div ref={caixa} className="relative">
      {aberto && (
        <nav id="menu-usuario-painel" aria-label="Sua conta no painel" className="absolute inset-x-0 bottom-full mb-2 rounded-2xl bg-white p-2 shadow-xl">
          <p className="px-3 pb-2 pt-1 text-xs text-tinta-2">
            <span className="block font-bold text-tinta">{u.nome}</span>
            <span className="block break-all">{u.email}</span>
          </p>
          <Link href="/" onClick={() => setAberto(false)} className={item}>
            <Icone nome="olho" tamanho={18} /> Ver site do participante
          </Link>
          {u.podeTrocarSenha && (
            <Link href="/admin/trocar-senha" onClick={() => setAberto(false)} className={item}>
              <Icone nome="escudo" tamanho={18} /> Trocar senha
            </Link>
          )}
          <form action={sairDeTodosAdmin}>
            <button type="submit" className={item} title="Encerra o painel em todos os computadores e celulares, inclusive este">
              <Icone nome="sair" tamanho={18} /> Sair de todos os aparelhos
            </button>
          </form>
          <form action={sairAdmin}>
            <button type="submit" className={cx(item, "text-pink-profundo")}>
              <Icone nome="sair" tamanho={18} /> Sair
            </button>
          </form>
        </nav>
      )}
      <button
        ref={botao}
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-controls="menu-usuario-painel"
        title={`${u.nome} (${u.email})`}
        className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/10"
      >
        <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amarelo text-sm font-bold text-tinta">
          {u.iniciais}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-bold text-white">{u.nome}</span>
          <span className="truncate text-xs text-white/70">{u.papel}</span>
        </span>
        <Icone nome="chevron" tamanho={18} className={cx("shrink-0 text-white/70 transition-transform motion-reduce:transition-none", !aberto && "rotate-180")} />
      </button>
    </div>
  );
}
