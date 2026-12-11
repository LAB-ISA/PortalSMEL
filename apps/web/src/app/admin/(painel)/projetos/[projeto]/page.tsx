import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CabecalhoAdmin, Indicador } from "@/components/admin/CabecalhoAdmin";
import { FormularioDados } from "@/components/admin/FormularioDados";
import { Icone } from "@/components/ui/Icone";
import { resumoProjeto } from "@/lib/admin";
import { botao, cx } from "@/lib/estilos";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarProjetoAdmin } from "@/lib/api/painel";
import { salvarProjeto } from "../../acoes-conteudo";

/** Uma busca por pedido (metadata e página pedem o mesmo projeto). */
const projetoDoPainel = cache(async (slug: string) => {
  const { token } = await exigirAdmin();
  return buscarProjetoAdmin(token, slug);
});

async function carregar(params: PageProps<"/admin/projetos/[projeto]">["params"]) {
  const { projeto } = await params;
  const p = await projetoDoPainel(projeto);
  if (!p) notFound();
  return p;
}

export async function generateMetadata({ params }: PageProps<"/admin/projetos/[projeto]">): Promise<Metadata> {
  return { title: (await carregar(params)).nome };
}

/** Área de um projeto (escolinha): turmas com vagas e matrículas, e os dados que aparecem no site. */
export default async function PaginaProjeto({ params, searchParams }: PageProps<"/admin/projetos/[projeto]">) {
  const p = await carregar(params);
  const criada = (await searchParams).turma === "criada";
  const r = resumoProjeto(p);

  return (
    <>
      <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1.5 text-sm text-tinta-2">
        <Link href="/admin" className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-azul hover:underline">
          <Icone nome="seta" tamanho={16} className="rotate-180" /> Eventos e projetos
        </Link>
        <Icone nome="seta" tamanho={13} className="text-tinta-3" />
        <span aria-current="page" className="font-semibold text-tinta">
          {p.nome}
        </span>
      </nav>
      <CabecalhoAdmin
        rotuloAcima="Projeto"
        titulo={p.nome}
        descricao={p.resumo}
        acoes={
          <>
            <Link href={`/projetos/${p.slug}`} className={botao("secundario", "sm")}>
              <Icone nome="olho" tamanho={16} /> Ver no site
            </Link>
            <Link href={`/admin/projetos/${p.slug}/matriculas`} className={botao("principal", "sm")}>
              <Icone nome="pessoas" tamanho={16} /> Matrículas
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Indicador rotulo="Turmas" valor={String(r.turmas)} detalhe={`${r.abertas} com matrícula aberta`} />
        <Indicador rotulo="Vagas" valor={String(r.vagas)} />
        <Indicador rotulo="Vagas ocupadas" valor={`${r.ocupacao}%`} detalhe={`${r.inscritos} de ${r.vagas}`} />
        <Indicador rotulo="Na lista de espera" valor={String(r.espera)} tom={r.espera ? "atencao" : "neutro"} />
      </div>

      <section aria-labelledby="titulo-turmas" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-turmas" className="text-2xl font-bold text-marinho">
            Turmas
          </h2>
          <Link href={`/admin/projetos/${p.slug}/turmas/nova`} className={botao("secundario", "sm")}>
            <Icone nome="mais" tamanho={16} /> Nova turma
          </Link>
        </div>
        {criada && (
          <p role="status" className="flex items-center gap-3 rounded-2xl border-2 border-turquesa bg-turquesa-claro p-4 text-sm font-semibold text-turquesa-profundo">
            <Icone nome="check" /> Turma criada.
          </p>
        )}
        <ul className="grid gap-4 md:grid-cols-2">
          {p.turmas.map((t) => {
            const pct = t.vagas ? Math.round((Math.min(t.inscritos, t.vagas) / t.vagas) * 100) : 0;
            return (
              <li key={t.id} className="cartao flex flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-lg font-bold leading-tight text-marinho">{t.nome}</h3>
                  <span
                    className={cx(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold",
                      t.matriculasAbertas ? "bg-verde-claro text-verde-escuro" : "bg-nevoa text-tinta-2",
                    )}
                  >
                    {t.matriculasAbertas ? "Matrículas abertas" : "Matrículas fechadas"}
                  </span>
                </div>
                <ul className="flex flex-col gap-1 text-sm text-tinta-2">
                  <li className="flex items-center gap-2">
                    <Icone nome="calendario" tamanho={15} className="text-azul" /> {t.diasSemana.join(" e ")}, {t.horario}
                  </li>
                  <li className="flex items-center gap-2">
                    <Icone nome="pino" tamanho={15} className="text-azul" /> {t.local}
                  </li>
                </ul>
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold">
                      {t.inscritos} de {t.vagas} vagas
                    </span>
                    <span className="tabular-nums text-tinta-3">{t.listaEspera ? `${t.listaEspera} na fila` : `${pct}%`}</span>
                  </div>
                  <div className="h-2 rounded-full bg-nevoa">
                    <div className={cx("h-full rounded-full", pct >= 100 ? "bg-laranja" : "bg-azul")} style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-5">
                  <Link
                    href={`/admin/projetos/${p.slug}/matriculas?turma=${encodeURIComponent(t.id)}`}
                    className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-azul hover:underline"
                  >
                    Ver matrículas <Icone nome="seta" tamanho={16} />
                  </Link>
                  <Link
                    href={`/admin/projetos/${p.slug}/turmas/${t.id}`}
                    className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-azul hover:underline"
                  >
                    Editar turma <Icone nome="editar" tamanho={15} />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="titulo-dados" className="flex flex-col gap-4">
        <h2 id="titulo-dados" className="text-2xl font-bold text-marinho">
          Dados do projeto
        </h2>
        <FormularioDados
          acao={salvarProjeto}
          ocultos={{ id: p.id }}
          campos={[
            { id: "nome", rotulo: "Nome do projeto", valor: p.nome },
            { id: "publico", rotulo: "Público", valor: p.publico },
            { id: "resumo", rotulo: "Resumo", valor: p.resumo, tipo: "longo", ajuda: "Uma ou duas frases para o cartão do projeto." },
            { id: "descricao", rotulo: "Descrição", valor: p.descricao, tipo: "longo" },
            { id: "responsavel", rotulo: "Responsável", valor: p.responsavel },
            { id: "contatoWhatsapp", rotulo: "WhatsApp para contato", valor: p.contatoWhatsapp ?? "", opcional: true, ajuda: "Com DDD, só números (ex.: 22999998888)." },
          ]}
        />
      </section>
    </>
  );
}
