import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { FormatoSelo } from "@/components/ui/Selos";
import { corOnda, cx, textoFaixa } from "@/lib/estilos";
import { totaisModalidade, unidadeVaga } from "@/lib/dados";
import type { Modalidade } from "@/lib/tipos";
import { hrefModalidade } from "@/lib/portal";

/** Cartão de modalidade no visual do Festival (faixa colorida, borda e sombra duras). */
export function CardModalidadeFestival({ modalidade: m }: { modalidade: Modalidade }) {
  const t = totaisModalidade(m);
  const cor = corOnda[m.cor];
  const ocupacao = t.vagas ? Math.round((t.inscritos / t.vagas) * 100) : 0;
  const emBreve = m.situacao === "em_breve";

  return (
    <Link
      href={hrefModalidade(m)}
      className="group flex flex-col overflow-hidden rounded-3xl border-2 border-tinta bg-white shadow-solida transition-transform hover:-translate-y-1"
    >
      <div className={cx("relative flex items-start justify-between gap-3 border-b-2 border-tinta px-5 pb-5 pt-4", cor.faixa, textoFaixa[m.cor])}>
        <div className="flex flex-col gap-1">
          <span className="titulo text-[1.75rem] leading-tight">{m.nome}</span>
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <Icone nome="calendario" tamanho={16} /> {m.data}
          </span>
        </div>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-tinta ring-2 ring-tinta">
          <Icone nome={m.icone} tamanho={26} />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <FormatoSelo formato={m.formato} />
          <span className="text-sm text-tinta-3">
            {m.atletasMin === m.atletasMax ? `${m.atletasMin} atleta${m.atletasMin > 1 ? "s" : ""}` : `${m.atletasMin} a ${m.atletasMax} atletas`}
          </span>
        </div>
        <p className="text-sm text-tinta-2">
          {m.categorias.length} categorias · {m.local}
        </p>
        <div className="mt-auto flex flex-col gap-1.5">
          {emBreve ? (
            <span className="text-sm font-bold text-roxo">Inscrições abrem em 15/12</span>
          ) : (
            <>
              <div className="flex items-baseline justify-between text-sm">
                <span className={cx("font-bold", t.restantes === 0 ? "text-tinta-2" : "text-turquesa-escuro")}>
                  {t.restantes === 0 ? "Esgotada" : `${t.restantes} ${unidadeVaga(m, t.restantes)} livres`}
                </span>
                <span className="tabular-nums text-tinta-3">{ocupacao}% ocupado</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#efebe5]" aria-hidden>
                <div className={cx("h-full rounded-full", ocupacao >= 80 ? "bg-laranja" : "bg-turquesa")} style={{ width: `${ocupacao}%` }} />
              </div>
            </>
          )}
        </div>
        <span className="flex items-center gap-1 text-sm font-bold text-pink-escuro group-hover:underline">
          Ver categorias <Icone nome="seta" tamanho={16} />
        </span>
      </div>
    </Link>
  );
}
