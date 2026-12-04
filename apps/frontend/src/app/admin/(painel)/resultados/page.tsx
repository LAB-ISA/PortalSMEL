import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { botao, cx } from "@/lib/estilos";
import { eventos, resultadosDoEvento } from "@/lib/dados";

export const metadata: Metadata = { title: "Resultados" };

const situacao = { aberto: "Inscrições abertas", em_breve: "Em breve", encerrado: "Encerrado" } as const;

export default function PaginaResultadosAdmin() {
  return (
    <>
      <CabecalhoAdmin titulo="Resultados" descricao="Lance a classificação, os grupos, os jogos e o mata-mata de cada categoria dos eventos." />
      <ul className="grid gap-4 md:grid-cols-2">
        {eventos.map((e) => {
          const categorias = e.modalidades.flatMap((m) => m.categorias.map((c) => ({ m, c })));
          const comResultado = resultadosDoEvento(e.slug).length;
          return (
            <li key={e.slug} className="flex flex-col gap-4 rounded-3xl border border-linha bg-white p-5">
              <div className="flex flex-col gap-1">
                <span className={cx("self-start rounded-full px-2.5 py-0.5 text-xs font-semibold", e.situacao === "encerrado" ? "bg-nevoa text-tinta-2" : "bg-azul-claro text-azul-escuro")}>
                  {situacao[e.situacao]}
                </span>
                <h2 className="text-xl font-bold text-azul-escuro">
                  {e.nome} {e.edicao}
                </h2>
                <p className="text-sm text-tinta-3">{e.periodo}</p>
              </div>
              <p className="text-sm text-tinta-2">
                <strong className="tabular-nums">{comResultado}</strong> de <strong className="tabular-nums">{categorias.length}</strong>{" "}
                {categorias.length === 1 ? "categoria" : "categorias"} com resultado
              </p>
              <Link href={`/admin/resultados/${e.slug}`} className={cx(botao("principal", "sm"), "self-start")}>
                Lançar resultados<span className="sr-only"> de {e.nome} {e.edicao}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
