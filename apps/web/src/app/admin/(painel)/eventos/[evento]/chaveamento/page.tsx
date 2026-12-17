import { ROTULO_FORMATO_CHAVEAMENTO, ROTULO_TIPO_PROVA, ROTULO_SITUACAO_CHAVEAMENTO, type SituacaoChaveamento } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { Icone } from "@/components/ui/Icone";
import { listarChaveamentos } from "@/lib/api/chaveamento";
import { agruparChaveamentoPorModalidade, resumoModalidade } from "@/lib/chaveamentoModalidades";
import { botao, cx } from "@/lib/estilos";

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
  const modalidades = agruparChaveamentoPorModalidade(resumos);
  const dadosModalidade = new Map(evento.modalidades.map((m) => [m.slug, m]));

  return (
    <>
      <CabecalhoAdmin
        titulo="Chaveamento"
        descricao="Escolha a modalidade e depois a categoria. O sorteio é feito na hora, só entre quem fez o check-in; quem chega depois vai para a lista de espera."
      />
      {resumos.some((r) => r.situacao !== "sem_sorteio") && (
        <Link href={`${base}/chaveamento/partidas`} className={cx(botao("principal"), "self-start")}>
          <Icone nome="tocar" tamanho={18} /> Controle de Partidas
        </Link>
      )}
      {resumos.length === 0 ? (
        <SemDados titulo="Nenhuma categoria cadastrada" texto="Cadastre as modalidades e as categorias para montar o chaveamento." />
      ) : (
        // Uma linha por modalidade; as categorias ficam fechadas dentro dela (details/summary: teclado e leitor de tela
        // sem JavaScript). Abre sozinha a modalidade com jogo em andamento, ou a única do evento.
        <ul className="flex flex-col gap-2">
          {modalidades.map((g) => {
            const dados = dadosModalidade.get(g.modalidadeSlug);
            return (
              <li key={g.modalidadeSlug}>
                <details open={g.aoVivo > 0 || g.emAndamento > 0 || modalidades.length === 1} className="group cartao overflow-hidden">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-nevoa/60 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-azul [&::-webkit-details-marker]:hidden">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-azul-claro text-azul-escuro">
                      {dados ? <PictogramaModalidade modalidade={dados} tamanho={22} /> : <Icone nome="trofeu" tamanho={20} />}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-bold text-marinho">{g.modalidade}</span>
                      <span className="text-sm text-tinta-2">{resumoModalidade(g)}</span>
                    </span>
                    <span className="flex flex-wrap justify-end gap-1.5">
                      {g.aoVivo > 0 && <AoVivo n={g.aoVivo} />}
                    </span>
                    <span className="hidden flex-wrap justify-end gap-1.5 sm:flex">
                      {g.emAndamento > 0 && <Selo situacao="em_andamento" texto={`${g.emAndamento} em andamento`} />}
                      {g.prontasParaSortear > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-laranja-claro px-2.5 py-0.5 text-xs font-bold text-laranja-profundo">
                          <Icone nome="alerta" tamanho={13} /> {g.prontasParaSortear} para sortear
                        </span>
                      )}
                    </span>
                    <Icone nome="chevron" tamanho={20} className="shrink-0 text-tinta-2 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                  </summary>
                  <ul className="divide-y divide-linha border-t border-linha">
                    {g.categorias.map((r) => (
                      <li key={r.categoriaId}>
                        <Link
                          href={`${base}/chaveamento/${r.categoriaId}`}
                          className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 hover:bg-nevoa sm:grid-cols-[minmax(0,1fr)_13rem_10rem_auto] sm:pl-17"
                        >
                          <span className="flex min-w-0 flex-col">
                            <span className="font-semibold">{r.categoria}</span>
                            {r.formato && <span className="text-xs text-tinta-3">{ROTULO_FORMATO_CHAVEAMENTO[r.formato]}</span>}
                            {r.prova && <span className="text-xs text-tinta-3">{ROTULO_TIPO_PROVA[r.prova]}</span>}
                          </span>
                          <span className="flex flex-wrap items-center justify-end gap-1.5 justify-self-end sm:justify-start sm:justify-self-start">
                            <Selo situacao={r.situacao} texto={ROTULO_SITUACAO_CHAVEAMENTO[r.situacao]} />
                            {r.aoVivo > 0 && <AoVivo n={r.aoVivo} />}
                          </span>
                          <span className="col-span-2 flex flex-wrap gap-x-3 text-sm text-tinta-2 sm:col-span-1">
                            <span className="flex items-center gap-1.5">
                              <Icone nome="check" tamanho={15} className="text-azul" /> {r.presentes} com check-in
                            </span>
                            {r.espera > 0 && (
                              <span className="flex items-center gap-1.5">
                                <Icone nome="fila" tamanho={15} className="text-azul" /> {r.espera} na espera
                              </span>
                            )}
                          </span>
                          <span className="hidden items-center gap-1 text-sm font-semibold text-azul-escuro sm:flex">
                            Abrir <Icone nome="seta" tamanho={15} />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/** Partidas com placar parcial lançado agora. Só placar lançado conta: hora marcada não é partida começada. */
function AoVivo({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-pink-escuro px-2.5 py-0.5 text-xs font-bold text-white">
      <span aria-hidden className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" /> {n} ao vivo
    </span>
  );
}

function Selo({ situacao, texto }: { situacao: SituacaoChaveamento; texto: string }) {
  return <span className={cx("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold", CLASSE[situacao])}>{texto}</span>;
}
