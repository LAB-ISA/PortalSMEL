"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { participante } from "@/lib/dados";

const links = [
  { href: "/", rotulo: "Início" },
  { href: "/eventos", rotulo: "Eventos" },
  { href: "/projetos", rotulo: "Projetos" },
  { href: "/calendario", rotulo: "Calendário" },
  { href: "/resultados", rotulo: "Resultados" },
  { href: "/noticias", rotulo: "Notícias" },
];

function ativo(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Cabeçalho único do portal da Secretaria de Esporte e Lazer, com a identidade da Prefeitura. */
export function Cabecalho() {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const [rolou, setRolou] = useState(false);

  useEffect(() => {
    const verificar = () => setRolou(window.scrollY > 8);
    verificar();
    window.addEventListener("scroll", verificar, { passive: true });
    return () => window.removeEventListener("scroll", verificar);
  }, []);

  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberto]);

  return (
    <>
    {/* Faixa institucional, como nos sites de governo: diz de quem é o portal antes de tudo. */}
    <div className="bg-marinho text-white/85">
      <div className="mx-auto flex h-8 max-w-6xl items-center justify-between gap-4 px-4 text-xs sm:px-6">
        <span className="font-semibold text-white">Prefeitura Municipal de Saquarema</span>
        <a href="https://www.saquarema.rj.gov.br/" className="hidden hover:text-white hover:underline sm:inline">
          Site da Prefeitura
        </a>
      </div>
    </div>
    <header
      className={cx(
        "sticky top-0 z-40 border-b border-linha bg-white transition-shadow duration-300",
        (rolou || aberto) && "shadow-[0_6px_24px_rgba(31,79,134,0.10)]",
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6 md:gap-6 lg:h-[76px]">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-3 rounded-lg"
          aria-label="Secretaria de Esporte e Lazer de Saquarema, página inicial"
        >
          <Image src="/marca/prefeitura-saquarema.png" alt="" width={1000} height={338} priority className="h-8 w-auto md:h-10" />
          <span className="h-8 w-px shrink-0 bg-linha md:h-10" aria-hidden />
          <span className="flex flex-col leading-tight">
            <span className="text-xs font-medium text-tinta-3">Secretaria de</span>
            <span className="font-placar text-xl font-bold leading-none text-marinho md:text-2xl">Esporte e Lazer</span>
          </span>
        </Link>

        <nav aria-label="Principal" className="mx-auto hidden h-full items-stretch gap-1 lg:flex">
          {links.map((l) => {
            const atual = ativo(pathname, l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={atual ? "page" : undefined}
                className={cx(
                  "relative inline-flex items-center px-3 text-[0.95rem] font-semibold transition-colors duration-200 after:absolute after:inset-x-3 after:-bottom-px after:h-[3px] after:transition-colors hover:text-marinho",
                  atual ? "text-marinho after:bg-verde" : "text-tinta-2 hover:after:bg-linha",
                )}
              >
                {l.rotulo}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link
            href="/minha-conta"
            aria-label={`Minha conta, ${participante.primeiroNome}`}
            className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-marinho/20 text-sm font-semibold text-marinho transition-colors duration-200 hover:border-marinho hover:bg-nevoa sm:pl-1.5 sm:pr-3.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-marinho text-sm font-bold text-white">
              {participante.primeiroNome.charAt(0)}
            </span>
            <span className="hidden sm:inline">Minha conta</span>
          </Link>
          <button
            type="button"
            onClick={() => setAberto((v) => !v)}
            aria-expanded={aberto}
            aria-controls="menu-portal"
            aria-label={aberto ? "Fechar menu" : "Abrir menu"}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-linha bg-white text-tinta transition-colors duration-200 hover:bg-azul-claro lg:hidden"
          >
            <Icone nome={aberto ? "fechar" : "menu"} tamanho={22} traco={2.4} />
          </button>
        </div>
      </div>

      {aberto && (
        <>
          <button
            type="button"
            onClick={() => setAberto(false)}
            aria-label="Fechar menu"
            tabIndex={-1}
            className="absolute inset-x-0 top-full h-dvh cursor-default bg-tinta/30 lg:hidden"
          />
          <nav
            id="menu-portal"
            aria-label="Principal"
            className="menu-desce absolute inset-x-0 top-full border-b border-linha bg-white shadow-[0_18px_30px_rgba(31,79,134,0.12)] lg:hidden"
          >
            <ul className="mx-auto flex max-w-6xl flex-col px-4 pb-3 pt-2 sm:px-6">
              {links.map((l) => {
                const atual = ativo(pathname, l.href);
                return (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={() => setAberto(false)}
                      aria-current={atual ? "page" : undefined}
                      className={cx(
                        "flex min-h-[52px] items-center gap-3 rounded-xl px-3 text-base font-semibold transition-colors duration-200 hover:bg-azul-claro",
                        atual ? "bg-azul-claro text-azul-escuro" : "text-tinta-2",
                      )}
                    >
                      <span className={cx("h-2 w-2 shrink-0 rounded-full", atual ? "bg-verde" : "bg-transparent")} aria-hidden />
                      {l.rotulo}
                    </Link>
                  </li>
                );
              })}
              <li className="mt-1.5 border-t border-linha pt-1.5">
                <Link href="/entrar" onClick={() => setAberto(false)} className="flex min-h-12 items-center px-3 text-sm font-semibold text-tinta-3">
                  Conectado como {participante.nome} · trocar de conta
                </Link>
              </li>
            </ul>
          </nav>
        </>
      )}
    </header>
    </>
  );
}
