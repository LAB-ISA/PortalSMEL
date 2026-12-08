import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import Link from "next/link";
import { CabecalhoAdmin, Indicador, SemDados } from "@/components/admin/CabecalhoAdmin";
import { Icone } from "@/components/ui/Icone";
import { resumoEvento } from "@/lib/admin";
import { botao, corOnda, cx } from "@/lib/estilos";
import type { Evento } from "@/lib/tipos";
import { formatarData, rotuloFormato } from "@/lib/portal";

/**
 * Visão geral de um evento: números das vagas cadastradas e a ocupação e a fila de cada modalidade, contadas pela API
 * a partir das inscrições reais. Sem inscrições ainda, mostra o aviso de que os números entram quando chegarem.
 */
export function VisaoGeralEvento({ evento, base }: { evento: Evento; base: string }) {
  const r = resumoEvento(evento);

  return (
    <>
      <CabecalhoAdmin
        titulo="Visão geral"
        descricao={evento.inscricoesAte ? `Inscrições até ${formatarData(evento.inscricoesAte)}.` : evento.periodo}
        acoes={
          <>
            <Link href={`${base}/dados`} className={botao("secundario", "sm")}>
              <Icone nome="editar" tamanho={16} /> Dados do evento
            </Link>
            <Link href={`${base}/modalidades/nova`} className={botao("principal", "sm")}>
              <Icone nome="mais" tamanho={16} /> Nova modalidade
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Indicador rotulo="Modalidades" valor={String(r.modalidades)} detalhe={`${r.categorias} ${r.categorias === 1 ? "categoria" : "categorias"}`} />
        <Indicador rotulo="Vagas" valor={r.vagas.toLocaleString("pt-BR")} detalhe="Somando todas as categorias" />
        <Indicador rotulo="Vagas ocupadas" valor={`${r.ocupacao}%`} detalhe={`${r.inscritos.toLocaleString("pt-BR")} de ${r.vagas.toLocaleString("pt-BR")}`} />
        <Indicador rotulo="Na lista de espera" valor={String(r.espera)} />
      </div>

      <section className="cartao flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-lg font-bold text-marinho">Modalidades</h2>
          <Link href={`${base}/modalidades`} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-azul hover:underline">
            Ver modalidades <Icone nome="seta" tamanho={16} />
          </Link>
        </div>
        <ul className="flex flex-col divide-y divide-linha">
          {evento.modalidades.map((m) => {
            const vagas = m.categorias.reduce((s, c) => s + c.vagas, 0);
            const inscritos = m.categorias.reduce((s, c) => s + Math.min(c.inscritos, c.vagas), 0);
            const pct = vagas ? Math.round((inscritos / vagas) * 100) : 0;
            return (
              <li key={m.slug} className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 py-3 first:pt-0 last:pb-0">
                <span className={cx("row-span-2 flex size-10 items-center justify-center rounded-xl", corOnda[m.cor].faixa, m.cor === "roxo" ? "text-white" : "text-tinta")}>
                  <PictogramaModalidade modalidade={m} tamanho={20} />
                </span>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="font-bold">
                    {m.nome} <span className="font-normal text-tinta-3">· {rotuloFormato(m)} · {m.data}</span>
                  </span>
                  <span className="tabular-nums text-tinta-3">
                    {inscritos}/{vagas} · <strong className="text-tinta">{pct}%</strong>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-nevoa">
                  <div className="h-full rounded-full bg-azul" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {r.inscritos === 0 && r.espera === 0 && (
        <SemDados titulo="Ainda sem inscrições" texto="Quando as primeiras inscrições chegarem, a ocupação de cada modalidade aparece aqui." />
      )}
    </>
  );
}
