"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { NomeIcone } from "@/lib/tipos";

interface Item {
  href: string;
  rotulo: string;
  icone: NomeIcone;
  contador?: number;
}

interface Props {
  usuario: { nome: string; iniciais: string; papel: string };
  contadores: { documentos: number; espera: number };
}

function ativo(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

export function BarraLateral({ usuario, contadores }: Props) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);

  const grupos: { titulo: string; itens: Item[] }[] = [
    { titulo: "Visão geral", itens: [{ href: "/admin", rotulo: "Painel", icone: "casa" }] },
    {
      titulo: "Evento",
      itens: [
        { href: "/admin/modalidades", rotulo: "Modalidades", icone: "bola" },
        { href: "/admin/categorias", rotulo: "Categorias e vagas", icone: "camadas" },
      ],
    },
    {
      titulo: "Inscrições",
      itens: [
        { href: "/admin/inscricoes", rotulo: "Inscrições", icone: "pessoas" },
        { href: "/admin/documentos", rotulo: "Análise de documentos", icone: "documento", contador: contadores.documentos },
        { href: "/admin/lista-de-espera", rotulo: "Lista de espera", icone: "fila", contador: contadores.espera },
      ],
    },
    { titulo: "Dados", itens: [{ href: "/admin/relatorios", rotulo: "Relatórios", icone: "grafico" }] },
  ];

  const navegacao = (
    <nav aria-label="Administração" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-5">
      {grupos.map((g) => (
        <div key={g.titulo} className="flex flex-col gap-1">
          <span className="px-3 text-xs font-semibold uppercase tracking-wider text-white/55">{g.titulo}</span>
          {g.itens.map((it) => {
            const sel = ativo(pathname, it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                onClick={() => setAberto(false)}
                aria-current={sel ? "page" : undefined}
                className={cx(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.95rem] font-semibold transition-colors",
                  sel ? "bg-pink-escuro text-white" : "text-white/85 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icone nome={it.icone} tamanho={20} />
                <span className="flex-1">{it.rotulo}</span>
                {it.contador ? (
                  <span className="min-w-6 rounded-full bg-amarelo px-1.5 py-0.5 text-center text-xs font-bold text-tinta">{it.contador}</span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const rodape = (
    <div className="flex flex-col gap-1 border-t border-white/10 p-3">
      <Link href="/" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-white/80 hover:bg-white/10">
        <Icone nome="olho" tamanho={18} /> Ver site do participante
      </Link>
      <div className="flex items-center gap-3 rounded-xl px-3 py-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amarelo text-sm font-bold text-tinta">{usuario.iniciais}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-bold text-white">{usuario.nome}</span>
          <span className="truncate text-xs text-white/60">{usuario.papel}</span>
        </span>
        <Link href="/admin/login" aria-label="Sair" className="flex h-10 w-10 items-center justify-center rounded-xl text-white/80 hover:bg-white/10">
          <Icone nome="sair" tamanho={18} />
        </Link>
      </div>
    </div>
  );

  const marca = (
    <Link href="/admin" className="flex items-center gap-3 bg-pink-fundo px-5 py-4">
      <Image src="/marca/logo-festival.png" alt="" width={900} height={740} className="h-12 w-auto" />
      <span className="flex flex-col leading-tight text-white">
        <span className="titulo text-lg">Painel</span>
        <span className="text-xs font-semibold text-white/85">Organização</span>
      </span>
    </Link>
  );

  return (
    <>
      {/* Desktop: barra fixa */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-tinta lg:flex">
        {marca}
        {navegacao}
        {rodape}
      </aside>

      {/* Celular e tablet: barra superior + gaveta */}
      <div className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 bg-tinta px-4 lg:hidden">
        <Link href="/admin" className="flex items-center gap-2 text-white">
          <span className="flex h-11 items-center rounded-xl bg-pink-fundo px-2">
            <Image src="/marca/logo-festival.png" alt="" width={900} height={740} className="h-9 w-auto" />
          </span>
          <span className="titulo text-lg">Painel</span>
        </Link>
        <button
          type="button"
          onClick={() => setAberto(true)}
          aria-expanded={aberto}
          aria-controls="gaveta-admin"
          aria-label="Abrir menu"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white"
        >
          <Icone nome="menu" tamanho={24} traco={2.4} />
        </button>
      </div>
      {aberto && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu da administração">
          <button type="button" aria-label="Fechar menu" onClick={() => setAberto(false)} className="absolute inset-0 bg-tinta/60" />
          <div id="gaveta-admin" className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col bg-tinta shadow-2xl">
            <div className="flex items-center justify-between bg-pink-fundo pr-3">
              {marca}
              <button type="button" onClick={() => setAberto(false)} aria-label="Fechar menu" className="flex h-11 w-11 items-center justify-center rounded-xl text-white hover:bg-white/15">
                <Icone nome="fechar" tamanho={22} />
              </button>
            </div>
            {navegacao}
            {rodape}
          </div>
        </div>
      )}
    </>
  );
}
