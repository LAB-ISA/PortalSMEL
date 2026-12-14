"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { sair } from "@/app/(site)/minha-conta/acoes";
import { sairAdmin } from "@/app/admin/acoes";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { NomeIcone } from "@/lib/tipos";

export const atalhosConta: { href: string; rotulo: string; icone: NomeIcone }[] = [
  { href: "/minha-conta", rotulo: "Visão geral", icone: "casa" },
  { href: "/minha-conta/notificacoes", rotulo: "Notificações", icone: "sino" },
  { href: "/minha-conta/inscricoes", rotulo: "Minhas inscrições", icone: "cracha" },
  { href: "/minha-conta/historico", rotulo: "Meu histórico", icone: "trofeu" },
  { href: "/minha-conta/documentos", rotulo: "Meus documentos", icone: "documento" },
  { href: "/minha-conta/dependentes", rotulo: "Dependentes", icone: "pessoas" },
  { href: "/minha-conta/dados", rotulo: "Meus dados", icone: "editar" },
];

const atalhosAdmin: { href: string; rotulo: string; icone: NomeIcone }[] = [
  { href: "/admin", rotulo: "Painel da organização", icone: "escudo" },
];

/**
 * Botão da conta no menu: avatar com a inicial e o primeiro nome. Abre uma lista com os atalhos da conta e "Sair".
 * Fecha com Esc (devolvendo o foco ao botão), clique fora ou ao escolher um atalho.
 */
export function MenuConta({
  nome,
  email,
  tipo = "usuario",
}: {
  nome: string;
  email: string;
  tipo?: "usuario" | "admin";
}) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const primeiroNome = nome.split(" ")[0];
  const atalhos = tipo === "admin" ? atalhosAdmin : atalhosConta;
  const acaoSair = tipo === "admin" ? sairAdmin : sair;

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        botaoRef.current?.focus();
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
      <button
        ref={botaoRef}
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-controls="menu-conta"
        className={cx(
          "flex h-11 items-center gap-2 rounded-full pl-1 pr-1 text-sm font-semibold transition-colors duration-200 sm:pr-3",
          "text-marinho hover:bg-nevoa group-data-[sobre-foto=true]/cab:text-white group-data-[sobre-foto=true]/cab:hover:bg-white/15",
          aberto && "bg-nevoa group-data-[sobre-foto=true]/cab:bg-white/15",
        )}
      >
        <span
          aria-hidden
          className={cx(
            "flex h-9 w-9 items-center justify-center rounded-full font-placar text-lg font-bold ring-2",
            "bg-marinho text-white ring-azul-claro group-data-[sobre-foto=true]/cab:bg-white group-data-[sobre-foto=true]/cab:text-marinho group-data-[sobre-foto=true]/cab:ring-white/40",
          )}
        >
          {primeiroNome.charAt(0)}
        </span>
        <span className="sr-only sm:not-sr-only">
          <span className="sr-only">Conta de </span>
          {primeiroNome}
        </span>
        <Icone nome="seta" tamanho={16} className={cx("hidden rotate-90 transition-transform sm:block", aberto && "-rotate-90")} />
      </button>

      {aberto && (
        <div
          id="menu-conta"
          className="menu-desce absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl border border-linha bg-white text-tinta shadow-[0_18px_40px_rgba(15,47,87,0.18)]"
        >
          <div className="flex items-center gap-3 border-b border-linha bg-nevoa px-4 py-3">
            <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-marinho font-placar text-xl font-bold text-white">
              {primeiroNome.charAt(0)}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-bold text-marinho">{nome}</span>
              <span className="truncate text-xs text-tinta-3">{email}</span>
            </span>
          </div>
          <nav aria-label="Atalhos da conta">
            <ul className="flex flex-col p-1.5">
              {atalhos.map((a) => (
                <li key={a.href}>
                  <Link
                    href={a.href}
                    onClick={() => setAberto(false)}
                    className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold text-tinta-2 hover:bg-azul-claro hover:text-azul-escuro"
                  >
                    <Icone nome={a.icone} tamanho={18} className="text-azul" />
                    {a.rotulo}
                  </Link>
                </li>
              ))}
              <li className="mt-1 border-t border-linha pt-1">
                <form action={acaoSair}>
                  <button
                    type="submit"
                    className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-tinta-2 hover:bg-nevoa"
                  >
                    <Icone nome="sair" tamanho={18} className="text-tinta-3" />
                    Sair
                  </button>
                </form>
              </li>
            </ul>
          </nav>
        </div>
      )}
    </div>
  );
}
