import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import type { NomeIcone } from "@/lib/tipos";

const atalhos: { href: string; rotulo: string; descricao: string; icone: NomeIcone }[] = [
  { href: "/calendario", rotulo: "Calendário", descricao: "Datas de todas as provas do ano", icone: "calendario" },
  { href: "/projetos", rotulo: "Projetos e escolinhas", descricao: "Turmas gratuitas para todas as idades", icone: "pessoas" },
  { href: "/resultados", rotulo: "Resultados", descricao: "Pódios dos eventos encerrados", icone: "grafico" },
  { href: "/minha-conta", rotulo: "Minha conta", descricao: "Suas inscrições e documentos", icone: "cracha" },
];

/** Lista de serviços do portal, no lugar dos botões coloridos: ícone, nome e para que serve. */
export function AtalhosPortal() {
  return (
    <nav aria-label="Serviços" className="overflow-hidden rounded-md border border-linha bg-white">
      <ul className="divide-y divide-linha">
        {atalhos.map((a) => (
          <li key={a.href}>
            <Link href={a.href} className="group flex items-center gap-4 px-4 py-4 transition-colors hover:bg-nevoa">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-marinho text-white">
                <Icone nome={a.icone} tamanho={20} />
              </span>
              <span className="flex flex-col">
                <span className="font-semibold text-marinho group-hover:underline">{a.rotulo}</span>
                <span className="text-sm text-tinta-3">{a.descricao}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
