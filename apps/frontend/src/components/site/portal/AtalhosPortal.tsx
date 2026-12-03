import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { NomeIcone } from "@/lib/tipos";

const atalhos: { href: string; rotulo: string; icone: NomeIcone }[] = [
  { href: "/calendario", rotulo: "Calendário", icone: "calendario" },
  { href: "/projetos", rotulo: "Projetos e escolinhas", icone: "pessoas" },
  { href: "/resultados", rotulo: "Resultados", icone: "grafico" },
  { href: "/minha-conta", rotulo: "Minha conta", icone: "cracha" },
];

/** Coluna de atalhos, inspirada nos botões do site da Prefeitura: ícone à esquerda e faixa colorida. */
export function AtalhosPortal() {
  return (
    <nav aria-label="Atalhos" className="flex flex-col gap-3">
      {atalhos.map((a, i) => (
        <Link
          key={a.href}
          href={a.href}
          className="flex min-h-14 items-stretch overflow-hidden rounded-2xl border border-linha bg-white shadow-sm transition-shadow hover:shadow-[0_8px_24px_rgba(31,79,134,0.16)]"
        >
          <span className={cx("flex w-14 shrink-0 items-center justify-center", i % 2 === 0 ? "text-azul" : "text-verde-escuro")}>
            <Icone nome={a.icone} tamanho={24} />
          </span>
          <span
            className={cx(
              "flex flex-1 items-center justify-between gap-2 rounded-l-2xl px-4 text-sm font-bold uppercase tracking-wide text-white",
              i % 2 === 0 ? "bg-azul" : "bg-verde-escuro",
            )}
          >
            {a.rotulo}
            <Icone nome="seta" tamanho={18} />
          </span>
        </Link>
      ))}
    </nav>
  );
}
