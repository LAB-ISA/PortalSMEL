import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import Link from "next/link";
import { FormatoSelo } from "@/components/ui/Selos";
import { corOnda, cx } from "@/lib/estilos";
import type { Modalidade } from "@/lib/tipos";
import { hrefModalidade, totaisModalidade, unidadeVaga } from "@/lib/portal";
import { proximaAbertura, textoAbertura } from "@/lib/abertura";

export function CardModalidade({ modalidade: m }: { modalidade: Modalidade }) {
  const t = totaisModalidade(m);
  const cor = corOnda[m.cor];
  const ocupacao = t.vagas ? Math.round((t.inscritos / t.vagas) * 100) : 0;
  const emBreve = m.situacao === "em_breve";
  const abreEm = emBreve ? proximaAbertura(m.categorias, new Date()) : null;

  return (
    <Link
      href={hrefModalidade(m)}
      className="group flex flex-col overflow-hidden rounded-md border border-linha bg-white transition-colors hover:border-marinho"
    >
      <span aria-hidden className={cx("h-1.5", cor.faixa)} />
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div className="flex flex-col gap-1">
          <span className="font-placar text-3xl font-bold leading-none text-marinho group-hover:underline">{m.nome}</span>
          <span className="text-sm font-semibold text-tinta-2">{m.data}</span>
        </div>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-nevoa text-marinho">
          <PictogramaModalidade modalidade={m} tamanho={26} />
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
          {m.categorias.length} categorias, {m.local}
        </p>
        <div className="mt-auto flex flex-col gap-1.5 border-t border-linha pt-4">
          {emBreve ? (
            <span className="text-sm font-bold text-azul-escuro">{abreEm ? `Inscrições: ${textoAbertura(abreEm).toLowerCase()}` : "Inscrições em breve"}</span>
          ) : (
            <>
              <div className="flex items-baseline justify-between text-sm">
                <span className={cx("font-bold", t.restantes === 0 ? "text-tinta-2" : "text-verde-escuro")}>
                  {t.restantes === 0 ? "Esgotada" : `${t.restantes} ${unidadeVaga(m, t.restantes)} livres`}
                </span>
                <span className="tabular-nums text-tinta-3">{ocupacao}% ocupado</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-nevoa" aria-hidden>
                <div className={cx("h-full rounded-full", ocupacao >= 80 ? "bg-laranja" : "bg-verde")} style={{ width: `${ocupacao}%` }} />
              </div>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}
