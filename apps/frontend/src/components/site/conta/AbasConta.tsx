"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { atalhosConta } from "./MenuConta";

/** Abas da área da conta. No celular rolam para o lado. */
export function AbasConta() {
  const pathname = usePathname();
  return (
    <nav aria-label="Seções da conta" className="-mb-px overflow-x-auto">
      <ul className="flex min-w-max gap-1">
        {atalhosConta.map((a) => {
          const atual = a.href === "/minha-conta" ? pathname === a.href : pathname.startsWith(a.href);
          return (
            <li key={a.href}>
              <Link
                href={a.href}
                aria-current={atual ? "page" : undefined}
                className={cx(
                  "flex min-h-12 items-center gap-2 border-b-[3px] px-3 text-sm font-semibold transition-colors sm:px-4",
                  atual ? "border-amarelo text-white" : "border-transparent text-white/75 hover:text-white",
                )}
              >
                <Icone nome={a.icone} tamanho={17} />
                {a.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
