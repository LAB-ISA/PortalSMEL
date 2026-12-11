import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { botao, cx } from "@/lib/estilos";
import { buscarProjetoPorSlug } from "@/lib/api/conteudo";
import { hrefMatricula } from "@/lib/matricula";

export async function generateMetadata({ params }: PageProps<"/projetos/[projeto]">): Promise<Metadata> {
  await connection();
  const { projeto } = await params;
  return { title: (await buscarProjetoPorSlug(projeto))?.nome ?? "Projeto" };
}

export default async function PaginaProjeto({ params }: PageProps<"/projetos/[projeto]">) {
  await connection();
  const { projeto: slug } = await params;
  const p = await buscarProjetoPorSlug(slug);
  if (!p) notFound();

  return (
    <>
      <TopoPagina
        titulo={p.nome}
        subtitulo={p.publico}
        imagem={p.imagem ?? undefined}
        trilha={[
          { href: "/", rotulo: "Início" },
          { href: "/projetos", rotulo: "Projetos e escolinhas" },
        ]}
      />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-6">
          <p className="text-base text-tinta-2">{p.descricao}</p>
          <section aria-labelledby="titulo-turmas" className="flex flex-col gap-4">
            <h2 id="titulo-turmas" className="text-3xl font-bold text-marinho">
              Turmas
            </h2>
            <ul className="grid gap-4 md:grid-cols-2">
              {p.turmas.map((t) => {
                const restantes = Math.max(0, t.vagas - t.inscritos);
                const lotada = restantes === 0;
                return (
                  <li key={t.id} className="flex flex-col gap-3 rounded-md border border-linha bg-white p-5">
                    <span className="text-lg font-bold text-tinta">{t.nome}</span>
                    <dl className="grid gap-1.5 text-sm text-tinta-2">
                      <div className="flex items-center gap-2">
                        <dt className="sr-only">Dias</dt>
                        <Icone nome="calendario" tamanho={16} className="text-azul" />
                        <dd className="capitalize">{t.diasSemana.join(", ")}</dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <dt className="sr-only">Horário</dt>
                        <Icone nome="relogio" tamanho={16} className="text-azul" />
                        <dd>{t.horario}</dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <dt className="sr-only">Local</dt>
                        <Icone nome="pino" tamanho={16} className="text-azul" />
                        <dd>{t.local}</dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <dt className="sr-only">Idade</dt>
                        <Icone nome="cracha" tamanho={16} className="text-azul" />
                        <dd>{t.faixaEtaria}</dd>
                      </div>
                    </dl>
                    <span className={cx("text-sm font-semibold", lotada ? "text-laranja-escuro" : "text-verde-escuro")}>
                      {lotada
                        ? `Turma lotada · ${t.listaEspera} na lista de espera`
                        : `${restantes} ${restantes === 1 ? "vaga livre" : "vagas livres"} de ${t.vagas}`}
                    </span>
                    {t.matriculasAbertas ? (
                      <Link href={hrefMatricula(p.slug, t.id)} className={cx(botao(lotada ? "secundario" : "principal"), "mt-auto")}>
                        {lotada ? "Entrar na lista de espera" : "Matricular"}
                      </Link>
                    ) : (
                      <button type="button" disabled className={cx(botao("secundario"), "mt-auto")}>
                        Matrículas fechadas
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
        <aside className="flex flex-col gap-3 self-start rounded-md bg-azul-claro p-5 text-sm text-azul-escuro lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">Contato</h2>
          <p>{p.responsavel}</p>
          <a
            href={`https://wa.me/${p.contatoWhatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 font-bold hover:underline"
          >
            <Icone nome="whatsapp" tamanho={18} /> Falar pelo WhatsApp
          </a>
        </aside>
      </div>
    </>
  );
}
