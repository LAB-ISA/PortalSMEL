import type { Metadata } from "next";
import { CabecalhoAdmin, Indicador, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarResumoAvaliacoes } from "@/lib/api/painel";
import { formatarQuando } from "@/lib/historico";
import { percentual, ROTULO_NOTA } from "@/lib/satisfacao";

export const metadata: Metadata = { title: "Satisfação" };

const media = (m: number | null) => (m === null ? "—" : m.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

/** Pesquisa de satisfação: quem teve presença no check-in dá uma nota de 1 a 5 no detalhe da inscrição. */
export default async function PaginaSatisfacao({ params }: PageProps<"/admin/eventos/[evento]/satisfacao">) {
  const [{ evento }, { token }] = await Promise.all([eventoDaRota(params), exigirAdmin()]);
  const r = await buscarResumoAvaliacoes(token, evento.slug);
  const taxa = percentual(r.total, r.presentes);

  return (
    <>
      <CabecalhoAdmin
        titulo="Satisfação"
        descricao="Depois da prova, quem teve a presença marcada no check-in recebe o certificado e pode dar uma nota de 1 a 5 (com comentário, se quiser) no detalhe da inscrição, em Minha conta."
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Indicador rotulo="Nota média" valor={media(r.media)} detalhe="de 1 a 5" />
        <Indicador rotulo="Respostas" valor={String(r.total)} />
        <Indicador rotulo="Taxa de resposta" valor={taxa === null ? "—" : `${taxa}%`} detalhe={`${r.presentes} com presença no check-in`} />
      </div>

      {r.modalidades.length === 0 ? (
        <SemDados titulo="Nenhuma resposta ainda" texto="As respostas aparecem aqui depois da prova, quando o check-in marca a presença dos atletas." />
      ) : (
        r.modalidades.map((m) => (
          <section key={m.modalidadeId} aria-labelledby={`sat-${m.modalidadeId}`} className="cartao flex flex-col gap-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`sat-${m.modalidadeId}`} className="text-xl font-bold text-marinho">
                {m.modalidade}
              </h2>
              <p className="text-sm text-tinta-2">
                Média <strong className="text-marinho">{media(m.media)}</strong> · {m.total} {m.total === 1 ? "resposta" : "respostas"}
              </p>
            </div>
            <dl className="flex flex-col gap-1.5">
              {[5, 4, 3, 2, 1].map((n) => {
                const qtd = m.distribuicao[n - 1];
                return (
                  <div key={n} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3 text-sm">
                    <dt>
                      {n} · {ROTULO_NOTA[n]}
                    </dt>
                    <dd className="h-3 overflow-hidden rounded-full bg-nevoa" aria-hidden>
                      <span className="block h-full rounded-full bg-azul" style={{ width: `${percentual(qtd, m.total) ?? 0}%` }} />
                    </dd>
                    <dd className="text-right font-semibold">{qtd}</dd>
                  </div>
                );
              })}
            </dl>
            {m.comentarios.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-bold text-tinta-3">Comentários</h3>
                <ul className="flex flex-col gap-2">
                  {m.comentarios.map((c, k) => (
                    <li key={k} className="rounded-md border border-linha p-3 text-sm">
                      <p>{c.comentario}</p>
                      <p className="mt-1 text-xs text-tinta-3">
                        Nota {c.nota} · {c.categoria} · {formatarQuando(c.criadaEm)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        ))
      )}
    </>
  );
}
