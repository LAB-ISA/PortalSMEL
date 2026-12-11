import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FormularioMatricula, type OpcaoAluno } from "@/components/site/FormularioMatricula";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { buscarDependentes, exigirUsuario } from "@/lib/api/conta";
import { buscarProjetoPorSlug } from "@/lib/api/conteudo";
import { botao } from "@/lib/estilos";
import { foraDaFaixa, idadeHoje, situacaoTurma } from "@/lib/matricula";

export const metadata: Metadata = { title: "Matrícula" };

const anos = (n: number) => `${n} ${n === 1 ? "ano" : "anos"}`;

export default async function PaginaMatricula({ params }: PageProps<"/matricula/[projeto]/[turma]">) {
  await connection();
  const { projeto: slug, turma: turmaId } = await params;
  const projeto = await buscarProjetoPorSlug(slug);
  const turma = projeto?.turmas.find((t) => t.id === turmaId);
  if (!projeto || !turma) notFound();

  const { perfil, token } = await exigirUsuario();
  const dependentes = await buscarDependentes(token);
  const situacao = situacaoTurma(turma);
  const restantes = Math.max(0, turma.vagas - turma.inscritos);

  const idadeConta = idadeHoje(perfil.dataNascimento);
  const opcoes: OpcaoAluno[] = [
    { valor: "eu", nome: `Eu (${perfil.nomeCompleto})`, detalhe: anos(idadeConta), bloqueio: foraDaFaixa("Você", idadeConta, turma) },
    ...dependentes.map((d) => {
      const idade = idadeHoje(d.dataNascimento);
      return { valor: d.id, nome: d.nomeCompleto, detalhe: `Dependente · ${anos(idade)}`, bloqueio: foraDaFaixa(d.nomeCompleto, idade, turma) };
    }),
  ];
  const documentos = turma.documentos ?? [];

  return (
    <>
      <TopoPagina
        titulo={situacao === "lotada" ? "Lista de espera" : "Matrícula"}
        subtitulo={`${projeto.nome}, turma ${turma.nome}`}
        trilha={[
          { href: "/", rotulo: "Início" },
          { href: "/projetos", rotulo: "Projetos e escolinhas" },
          { href: `/projetos/${projeto.slug}`, rotulo: projeto.nome },
        ]}
      />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          {situacao === "fechada" ? (
            <div className="flex flex-col items-start gap-4 rounded-md border border-linha bg-white p-6">
              <h2 className="text-2xl font-bold text-marinho">As matrículas desta turma estão fechadas</h2>
              <p className="text-tinta-2">Fale com a coordenação pelo WhatsApp do projeto para saber da próxima abertura.</p>
              <Link href={`/projetos/${projeto.slug}`} className={botao("secundario", "sm")}>
                Ver {projeto.nome}
              </Link>
            </div>
          ) : (
            <>
              {situacao === "lotada" && (
                <p className="flex items-start gap-3 rounded-md border border-borda bg-nevoa p-4 text-sm font-semibold text-tinta-2">
                  <Icone nome="fila" className="mt-0.5 shrink-0" />
                  A turma está lotada{turma.listaEspera ? ` e ${turma.listaEspera} ${turma.listaEspera === 1 ? "pessoa espera" : "pessoas esperam"}` : ""}. Você
                  entra na lista de espera; se abrir vaga, avisamos por e-mail e você tem 48 horas para confirmar.
                </p>
              )}
              <FormularioMatricula turmaId={turma.id} opcoes={opcoes} lotada={situacao === "lotada"} volta={`/matricula/${projeto.slug}/${turma.id}`} />
              {documentos.length > 0 && (
                <section aria-labelledby="titulo-docs" className="flex flex-col gap-2 rounded-md border border-linha bg-white p-5">
                  <h2 id="titulo-docs" className="text-lg font-bold text-marinho">
                    Documentos pedidos
                  </h2>
                  <p className="text-sm text-tinta-2">
                    Depois de matricular, você tem 7 dias para enviar. Os que já estão no perfil de quem vai fazer as aulas contam sozinhos.
                  </p>
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {documentos.map((d) => (
                      <li key={d.slug} className="flex items-center gap-2">
                        <Icone nome="documento" tamanho={16} className="text-azul" /> {d.nome}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
        <aside className="flex flex-col gap-3 self-start rounded-md bg-nevoa p-5 text-sm lg:sticky lg:top-24">
          <h2 className="text-lg font-bold text-marinho">{turma.nome}</h2>
          <dl className="flex flex-col gap-2">
            {[
              { icone: "calendario" as const, rotulo: "Dias", valor: turma.diasSemana.join(", ") },
              { icone: "relogio" as const, rotulo: "Horário", valor: turma.horario },
              { icone: "pino" as const, rotulo: "Local", valor: turma.local },
              { icone: "cracha" as const, rotulo: "Idade", valor: turma.faixaEtaria },
            ].map((d) => (
              <div key={d.rotulo} className="flex items-center gap-2">
                <dt className="sr-only">{d.rotulo}</dt>
                <Icone nome={d.icone} tamanho={16} className="shrink-0 text-azul" />
                <dd>{d.valor}</dd>
              </div>
            ))}
          </dl>
          {situacao === "aberta" && (
            <p className="font-semibold text-verde-escuro">
              {restantes} {restantes === 1 ? "vaga livre" : "vagas livres"} de {turma.vagas}
            </p>
          )}
        </aside>
      </div>
    </>
  );
}
