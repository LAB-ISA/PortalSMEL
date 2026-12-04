"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogosAlternados } from "@/components/site/LogosAlternados";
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

/** Na home, quanto rolar (px) até o cabeçalho sair de cima da foto e ficar branco. */
const ROLAGEM_SOLIDO = 64;

/**
 * Cabeçalho único do portal da Secretaria de Esporte e Lazer, com a identidade da Prefeitura.
 * Na home ele fica fixo e transparente sobre a foto do topo (texto e marcas em branco); depois de
 * ROLAGEM_SOLIDO px, ou com o menu aberto, volta ao branco de sempre e a faixa da Prefeitura sobe.
 * Nas outras páginas nada muda.
 */
export function Cabecalho() {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const [rolou, setRolou] = useState(false);
  const [passouTopo, setPassouTopo] = useState(false);
  const home = pathname === "/";
  const sobreFoto = home && !passouTopo && !aberto;

  useEffect(() => {
    const verificar = () => {
      setRolou(window.scrollY > 8);
      setPassouTopo(window.scrollY > ROLAGEM_SOLIDO);
    };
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
    <div
      className={
        home
          ? cx(
              "fixed inset-x-0 top-0 z-40 transition-transform duration-300 motion-reduce:transition-none",
              (passouTopo || aberto) && "-translate-y-8",
            )
          : "contents"
      }
    >
    {/* Faixa institucional, como nos sites de governo: diz de quem é o portal antes de tudo. */}
    <div className={cx("text-white/85", home ? "border-b border-white/15 bg-marinho/40 backdrop-blur-[2px]" : "bg-marinho")}>
      <div className="flex h-8 w-full items-center justify-between gap-4 px-4 text-xs sm:px-6 lg:px-8">
        <span className="font-semibold text-white">Prefeitura Municipal de Saquarema</span>
        <a href="https://www.saquarema.rj.gov.br/" className="hidden hover:text-white hover:underline sm:inline">
          Site da Prefeitura
        </a>
      </div>
    </div>
    <header
      className={cx(
        "z-40 border-b transition-[background-color,border-color,box-shadow] duration-300 motion-reduce:transition-none",
        home ? "relative" : "sticky top-0",
        sobreFoto ? "border-white/15 bg-transparent" : "border-linha bg-white",
        !sobreFoto && (rolou || aberto) && "shadow-[0_6px_24px_rgba(31,79,134,0.10)]",
      )}
    >
      <div className="flex h-16 w-full items-center gap-3 px-4 sm:px-6 md:gap-6 lg:grid lg:h-[76px] lg:grid-cols-[1fr_auto_1fr] lg:px-8">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-3 rounded-lg lg:justify-self-start"
          aria-label="Secretaria de Esporte e Lazer de Saquarema, página inicial"
        >
          <LogosAlternados sobreFoto={sobreFoto} />
        </Link>

        <nav aria-label="Principal" className="hidden h-full items-stretch gap-1 lg:flex">
          {links.map((l) => {
            const atual = ativo(pathname, l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={atual ? "page" : undefined}
                className={cx(
                  "relative inline-flex items-center px-3 text-[0.95rem] font-semibold transition-colors duration-200 after:absolute after:inset-x-3 after:-bottom-px after:h-[3px] after:transition-colors",
                  sobreFoto
                    ? atual
                      ? "text-white after:bg-amarelo"
                      : "text-white/90 hover:text-white hover:after:bg-white/50"
                    : atual
                      ? "text-marinho after:bg-verde"
                      : "text-tinta-2 hover:text-marinho hover:after:bg-linha",
                )}
              >
                {l.rotulo}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:justify-self-end">
          <Link
            href="/minha-conta"
            className={cx(
              "flex h-11 min-w-11 items-center justify-center gap-2 rounded-md border text-sm font-semibold transition-colors duration-200 sm:pl-1.5 sm:pr-3.5",
              sobreFoto
                ? "border-white/40 text-white hover:border-white hover:bg-white/10"
                : "border-marinho/20 text-marinho hover:border-marinho hover:bg-nevoa",
            )}
          >
            <span
              aria-hidden
              className={cx(
                "flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold",
                sobreFoto ? "bg-white text-marinho" : "bg-marinho text-white",
              )}
            >
              {participante.primeiroNome.charAt(0)}
            </span>
            <span className="sr-only sm:not-sr-only">Minha conta</span>
          </Link>
          <button
            type="button"
            onClick={() => setAberto((v) => !v)}
            aria-expanded={aberto}
            aria-controls="menu-portal"
            aria-label={aberto ? "Fechar menu" : "Abrir menu"}
            className={cx(
              "flex h-11 w-11 items-center justify-center rounded-md border transition-colors duration-200 lg:hidden",
              sobreFoto
                ? "border-white/40 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20"
                : "border-linha bg-white text-tinta hover:bg-azul-claro",
            )}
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
    </div>
  );
}
