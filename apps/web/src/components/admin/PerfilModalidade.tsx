import Link from "next/link";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { Icone } from "@/components/ui/Icone";
import { corOnda, cx } from "@/lib/estilos";
import type { Modalidade } from "@/lib/tipos";

export type AbaModalidade = "dados" | "categorias";

/**
 * Topo do perfil de uma modalidade no painel: volta para a lista, o nome e as abas (dados e foto; categorias e vagas).
 * `base` é o endereço da área do evento (ex.: /admin/eventos/festival-de-verao-2027).
 */
export function PerfilModalidade({ m, base, aba, descricao }: { m: Modalidade; base: string; aba: AbaModalidade; descricao?: string }) {
  const raiz = `${base}/modalidades/${m.slug}`;
  const abas: { id: AbaModalidade; rotulo: string; href: string; icone: "editar" | "camadas" }[] = [
    { id: "dados", rotulo: "Dados e foto", href: raiz, icone: "editar" },
    { id: "categorias", rotulo: "Categorias e vagas", href: `${raiz}/categorias`, icone: "camadas" },
  ];
  return (
    <>
      <Link href={`${base}/modalidades`} className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold text-azul hover:underline">
        <Icone nome="seta" tamanho={16} className="rotate-180" /> Modalidades
      </Link>
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={cx("mt-1 flex size-11 shrink-0 items-center justify-center rounded-full", corOnda[m.cor].faixa, m.cor === "roxo" ? "text-white" : "text-tinta")}
        >
          <PictogramaModalidade modalidade={m} tamanho={22} />
        </span>
        <div className="min-w-0 flex-1">
          <CabecalhoAdmin titulo={m.nome} descricao={descricao} />
        </div>
      </div>
      <nav aria-label={`Perfil de ${m.nome}`} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-2 sm:w-auto">
          {abas.map((a) => (
            <li key={a.id}>
              <Link
                href={a.href}
                aria-current={a.id === aba ? "page" : undefined}
                className={cx(
                  "flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border-2 px-4 text-sm font-bold",
                  a.id === aba ? "border-marinho bg-marinho text-white" : "border-linha bg-white text-tinta-2 hover:border-borda",
                )}
              >
                <Icone nome={a.icone} tamanho={16} /> {a.rotulo}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
