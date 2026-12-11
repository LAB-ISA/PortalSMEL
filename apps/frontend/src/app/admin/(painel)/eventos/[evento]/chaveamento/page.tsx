import { ROTULO_FORMATO_CHAVEAMENTO, ROTULO_SITUACAO_CHAVEAMENTO, type ResumoChaveamento, type SituacaoChaveamento } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { Icone } from "@/components/ui/Icone";
import { listarChaveamentos } from "@/lib/api/chaveamento";
import { cx } from "@/lib/estilos";

export const metadata: Metadata = { title: "Chaveamento" };

const CLASSE: Record<SituacaoChaveamento, string> = {
  sem_sorteio: "bg-nevoa text-tinta-3",
  sorteado: "bg-azul-claro text-azul-escuro",
  em_andamento: "bg-amarelo-claro text-amarelo-profundo",
  encerrado: "bg-verde-claro text-verde-escuro",
};

export default async function PaginaChaveamentos({ params }: PageProps<"/admin/eventos/[evento]/chaveamento">) {
  const { evento, token, base } = await eventoDaRota(params);
  const resumos = await listarChaveamentos(token, evento.slug);
  const porModalidade = new Map<string, ResumoChaveamento[]>();
  for (const r of resumos) porModalidade.set(r.modalidade, [...(porModalidade.get(r.modalidade) ?? []), r]);

  return (
    <>
      <CabecalhoAdmin
        titulo="Chaveamento"
        descricao="Escolha a categoria. O sorteio é feito na hora, só entre quem fez o check-in; quem chega depois vai para a lista de espera."
      />
      {resumos.length === 0 ? (
        <SemDados titulo="Nenhuma categoria cadastrada" texto="Cadastre as modalidades e as categorias para montar o chaveamento." />
      ) : (
        <div className="flex flex-col gap-6">
          {[...porModalidade].map(([modalidade, itens]) => (
            <section key={modalidade} aria-label={modalidade} className="flex flex-col gap-3">
              <h2 className="text-lg font-bold text-marinho">{modalidade}</h2>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {itens.map((r) => (
                  <li key={r.categoriaId}>
                    <Link href={`${base}/chaveamento/${r.categoriaId}`} className="cartao flex h-full flex-col gap-2 p-4 hover:border-azul">
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-bold">{r.categoria}</span>
                        <span className={cx("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold", CLASSE[r.situacao])}>{ROTULO_SITUACAO_CHAVEAMENTO[r.situacao]}</span>
                      </span>
                      <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-tinta-2">
                        <span className="flex items-center gap-1.5">
                          <Icone nome="check" tamanho={15} className="text-azul" /> {r.presentes} com check-in
                        </span>
                        {r.espera > 0 && (
                          <span className="flex items-center gap-1.5">
                            <Icone nome="fila" tamanho={15} className="text-azul" /> {r.espera} na espera
                          </span>
                        )}
                      </span>
                      {r.formato && <span className="text-xs text-tinta-3">{ROTULO_FORMATO_CHAVEAMENTO[r.formato]}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
