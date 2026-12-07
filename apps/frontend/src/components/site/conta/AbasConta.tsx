"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { sair } from "@/app/(site)/minha-conta/acoes";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { atalhosConta } from "./MenuConta";

/** Menu da área da conta: vertical na lateral (computador), em linha com rolagem lateral (celular). */
export function AbasConta() {
  const pathname = usePathname();
  return (
    <nav aria-label="Seções da conta" className="-mx-1 overflow-x-auto lg:mx-0 lg:overflow-visible">
      <ul className="flex min-w-max gap-1 px-1 lg:min-w-0 lg:flex-col lg:px-0">
        {atalhosConta.map((a) => {
          const atual = a.href === "/minha-conta" ? pathname === a.href : pathname.startsWith(a.href);
          return (
            <li key={a.href}>
              <Link
                href={a.href}
                aria-current={atual ? "page" : undefined}
                className={cx(
                  "relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors",
                  atual ? "bg-azul-claro text-azul-escuro" : "text-tinta-2 hover:bg-nevoa hover:text-marinho",
                )}
              >
                {atual && <span aria-hidden className="absolute inset-y-2 left-0 hidden w-1 rounded-full bg-azul lg:block" />}
                <Icone nome={a.icone} tamanho={18} className={atual ? "text-azul" : "text-tinta-3"} />
                {a.rotulo}
              </Link>
            </li>
          );
        })}
        <li className="lg:mt-2 lg:border-t lg:border-linha lg:pt-2">
          <form action={sair}>
            <button
              type="submit"
              className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-tinta-3 hover:bg-nevoa hover:text-tinta"
            >
              <Icone nome="sair" tamanho={18} />
              Sair
            </button>
          </form>
        </li>
      </ul>
    </nav>
  );
}
