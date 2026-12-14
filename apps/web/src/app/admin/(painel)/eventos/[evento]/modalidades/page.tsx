import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import type { Metadata } from "next";
import { eventoDaRota } from "@/components/admin/areaEvento";
import Link from "next/link";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { Icone } from "@/components/ui/Icone";
import { FormatoSelo } from "@/components/ui/Selos";
import { botao, corOnda, cx } from "@/lib/estilos";
import { hrefModalidade, totaisModalidade, unidadeVaga } from "@/lib/portal";
import type { SituacaoModalidade } from "@/lib/tipos";

export const metadata: Metadata = { title: "Modalidades" };

const situacao: Record<SituacaoModalidade, { rotulo: string; classe: string; icone: "check" | "relogio" | "parar" }> = {
  aberta: { rotulo: "Inscrições abertas", classe: "bg-turquesa-claro text-turquesa-profundo", icone: "check" },
  em_breve: { rotulo: "Em breve", classe: "bg-azul-claro text-azul-escuro", icone: "relogio" },
  encerrada: { rotulo: "Encerrada", classe: "bg-areia text-tinta-2", icone: "parar" },
};

export default async function PaginaAdminModalidades({ params }: PageProps<"/admin/eventos/[evento]/modalidades">) {
  const { evento, base } = await eventoDaRota(params);
  return (
    <>
      <CabecalhoAdmin
        titulo="Modalidades"
        descricao="Cada modalidade define o formato (individual, dupla ou equipe), os documentos exigidos e suas categorias."
        acoes={
          <Link href={`${base}/modalidades/nova`} className={botao("principal", "sm")}>
            <Icone nome="mais" tamanho={16} /> Nova modalidade
          </Link>
        }
      />

      <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {evento.modalidades.map((m) => {
          const t = totaisModalidade(m);
          const s = situacao[m.situacao];
          const pct = t.vagas ? Math.round((t.inscritos / t.vagas) * 100) : 0;
          return (
            <li key={m.slug}>
              <article className="flex h-full flex-col gap-4 cartao p-5">
                <div className="flex items-start gap-3">
                  <span className={cx("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl", corOnda[m.cor].faixa, m.cor === "roxo" ? "text-white" : "text-tinta")}>
                    <PictogramaModalidade modalidade={m} tamanho={24} />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h2 className="text-xl font-bold leading-tight text-marinho">{m.nome}</h2>
                    <p className="text-sm text-tinta-3">
                      {m.data} · {m.local}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", s.classe)}>
                    <Icone nome={s.icone} tamanho={14} traco={2.2} /> {s.rotulo}
                  </span>
                  {m.tipo === "aulao" && <span className="rounded-full bg-azul-claro px-2.5 py-1 text-xs font-bold text-azul-escuro">Aulão</span>}
                  <FormatoSelo formato={m.formato} />
                  <span className="rounded-full bg-areia px-2.5 py-1 text-xs font-semibold text-tinta-2">
                    {m.atletasMin === m.atletasMax ? m.atletasMin : `${m.atletasMin}–${m.atletasMax}`} por inscrição
                  </span>
                </div>

                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <div className="rounded-2xl bg-nevoa p-3">
                    <dt className="text-xs text-tinta-3">Categorias</dt>
                    <dd className="text-lg font-bold">{m.categorias.length}</dd>
                  </div>
                  <div className="rounded-2xl bg-nevoa p-3">
                    <dt className="text-xs text-tinta-3">Vagas</dt>
                    <dd className="text-lg font-bold">{t.vagas}</dd>
                  </div>
                  <div className="rounded-2xl bg-nevoa p-3">
                    <dt className="text-xs text-tinta-3">Na fila</dt>
                    <dd className="text-lg font-bold">{t.espera}</dd>
                  </div>
                </dl>

                {m.situacao === "aberta" ? (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold">
                        {t.inscritos} de {t.vagas} {unidadeVaga(m, t.vagas)} ocupadas
                      </span>
                      <span className="tabular-nums text-tinta-3">{pct}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#efebe5]">
                      <div className={cx("h-full rounded-full", pct >= 85 ? "bg-laranja" : "bg-turquesa")} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                ) : (
                  <p className="text-sm font-semibold text-azul-escuro">{m.situacao === "encerrada" ? "Inscrições encerradas" : "Inscrições ainda não abriram"}</p>
                )}

                <div className="mt-auto flex flex-wrap gap-2 border-t border-linha pt-4">
                  <Link href={`${base}/modalidades/${m.slug}`} className={botao("secundario", "sm")}>
                    <Icone nome="editar" tamanho={16} /> Editar
                  </Link>
                  <Link href={`${base}/modalidades/${m.slug}/categorias`} className={botao("fantasma", "sm")}>
                    <Icone nome="camadas" tamanho={16} /> Categorias e vagas
                  </Link>
                  <Link href={hrefModalidade(m)} className={cx(botao("fantasma", "sm"), "ml-auto")} aria-label={`Ver ${m.nome} no site`}>
                    <Icone nome="olho" tamanho={16} />
                  </Link>
                </div>
              </article>
            </li>
          );
        })}
        <li>
          <Link
            href={`${base}/modalidades/nova`}
            className="flex h-full min-h-60 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-borda p-5 text-center text-tinta-2 hover:border-azul hover:bg-white"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-azul-claro text-azul-escuro">
              <Icone nome="mais" />
            </span>
            <span className="font-bold text-tinta">Cadastrar modalidade</span>
            <span className="max-w-60 text-sm">Surf, corrida, natação… qualquer prova, no formato que precisar.</span>
          </Link>
        </li>
      </ul>
    </>
  );
}
