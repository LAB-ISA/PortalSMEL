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
  { href: "/modalidades", rotulo: "Modalidades" },
  { href: "/minha-conta", rotulo: "Minhas inscrições" },
  { href: "/minha-conta/documentos", rotulo: "Documentos" },
];

function ativo(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/minha-conta") return pathname === "/minha-conta" || pathname.startsWith("/minha-conta/inscricoes");
  return pathname.startsWith(href);
}

export function Cabecalho() {
  const pathname = usePathname();
  // A página inicial tem um header próprio, claro e com as duas logos. As outras páginas seguem com o de sempre.
  return pathname === "/" ? <CabecalhoInicio pathname={pathname} /> : <CabecalhoPadrao pathname={pathname} />;
}

function CabecalhoPadrao({ pathname }: { pathname: string }) {
  const [aberto, setAberto] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-pink-fundo shadow-[0_2px_0_#231f20]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-6">
        <Link href="/" className="flex shrink-0 items-center" aria-label="Festival de Verão Saquarema, início">
          <Image src="/marca/logo-festival.png" alt="" width={900} height={740} priority className="h-11 w-auto sm:h-14" />
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cx(
                "rounded-full px-4 py-2.5 text-[0.95rem] font-bold text-white transition-colors",
                ativo(pathname, l.href) ? "bg-tinta" : "hover:bg-white/15",
              )}
            >
              {l.rotulo}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/minha-conta"
            className="hidden items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-sm font-bold text-tinta sm:flex"
          >
            <span className="titulo flex h-8 w-8 items-center justify-center rounded-full bg-amarelo text-base">M</span>
            {participante.primeiroNome}
          </Link>
          <button
            type="button"
            onClick={() => setAberto((v) => !v)}
            aria-expanded={aberto}
            aria-controls="menu-site"
            aria-label={aberto ? "Fechar menu" : "Abrir menu"}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-white lg:hidden"
          >
            <Icone nome={aberto ? "fechar" : "menu"} tamanho={24} traco={2.4} />
          </button>
        </div>
      </div>

      {aberto && (
        <nav id="menu-site" aria-label="Principal" className="border-t-2 border-tinta bg-white lg:hidden">
          <ul className="mx-auto flex max-w-6xl flex-col px-4 py-2">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setAberto(false)}
                  className={cx(
                    "flex min-h-12 items-center justify-between rounded-xl px-3 text-base font-bold",
                    ativo(pathname, l.href) ? "bg-pink-claro text-pink-profundo" : "text-tinta",
                  )}
                >
                  {l.rotulo}
                  <Icone nome="seta" tamanho={18} />
                </Link>
              </li>
            ))}
            <li className="mt-1 border-t border-linha pt-2">
              <Link href="/entrar" onClick={() => setAberto(false)} className="flex min-h-12 items-center px-3 text-sm font-semibold text-tinta-3">
                Conectado como {participante.nome} · trocar de conta
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}

function CabecalhoInicio({ pathname }: { pathname: string }) {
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
    <header
      className={cx(
        "sticky top-0 z-40 border-b border-linha bg-white/90 backdrop-blur-md backdrop-saturate-150 transition-shadow duration-300",
        (rolou || aberto) && "shadow-[0_6px_24px_rgba(35,31,32,0.08)]",
      )}
    >
      <div
        className={cx(
          "mx-auto flex max-w-6xl items-center gap-3 px-4 transition-[height] duration-300 sm:px-6 md:gap-6",
          rolou ? "h-14 md:h-[60px] lg:h-16" : "h-[60px] md:h-[68px] lg:h-[76px]",
        )}
      >
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-lg md:gap-4"
          aria-label="Prefeitura de Saquarema e Festival de Verão Saquarema, página inicial"
        >
          <Image
            src="/marca/prefeitura-saquarema.png"
            alt=""
            width={1000}
            height={338}
            priority
            className={cx("w-auto transition-[height] duration-300", rolou ? "h-[26px] md:h-[30px] lg:h-[34px]" : "h-7 md:h-9 lg:h-10")}
          />
          <span className="h-7 w-px shrink-0 bg-linha md:h-9" aria-hidden />
          <Image
            src="/marca/logo-festival.png"
            alt=""
            width={900}
            height={740}
            priority
            className={cx("w-auto transition-[height] duration-300", rolou ? "h-9 md:h-10 lg:h-11" : "h-10 md:h-12 lg:h-[54px]")}
          />
        </Link>

        <nav aria-label="Principal" className="mx-auto hidden items-center gap-0.5 lg:flex">
          {links.map((l) => {
            const atual = ativo(pathname, l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={atual ? "page" : undefined}
                className={cx(
                  "relative inline-flex h-[42px] items-center rounded-full px-4 text-[0.95rem] font-semibold transition-colors duration-200 hover:bg-areia hover:text-tinta",
                  atual
                    ? "text-tinta after:absolute after:bottom-1 after:left-1/2 after:h-[3px] after:w-[18px] after:-translate-x-1/2 after:rounded-full after:bg-pink-escuro"
                    : "text-tinta-2",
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
            className="flex h-11 min-w-11 items-center justify-center gap-2.5 rounded-full border border-transparent text-sm font-semibold text-tinta transition-colors duration-200 sm:border-linha sm:bg-white sm:pl-1 sm:pr-4 sm:hover:border-borda sm:hover:bg-areia-2"
          >
            <span className="titulo flex h-9 w-9 items-center justify-center rounded-full bg-amarelo text-[1.05rem]">
              {participante.primeiroNome.charAt(0)}
            </span>
            <span className="hidden sm:inline">{participante.primeiroNome}</span>
          </Link>
          <button
            type="button"
            onClick={() => setAberto((v) => !v)}
            aria-expanded={aberto}
            aria-controls="menu-inicio"
            aria-label={aberto ? "Fechar menu" : "Abrir menu"}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-linha bg-white text-tinta transition-colors duration-200 hover:bg-areia lg:hidden"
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
            id="menu-inicio"
            aria-label="Principal"
            className="menu-desce absolute inset-x-0 top-full border-b border-linha bg-white shadow-[0_18px_30px_rgba(35,31,32,0.12)] lg:hidden"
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
                        "flex min-h-[52px] items-center gap-3 rounded-xl px-3 text-base font-semibold transition-colors duration-200 hover:bg-areia",
                        atual ? "bg-areia-2 text-tinta" : "text-tinta-2",
                      )}
                    >
                      <span className={cx("h-2 w-2 shrink-0 rounded-full", atual ? "bg-pink-escuro" : "bg-transparent")} aria-hidden />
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
  );
}
