import type { Metadata } from "next";
import Link from "next/link";
import { AtualizarNaAbertura } from "@/components/site/AtualizarNaAbertura";
import { categoriaAbertaAgora, textoAbertura } from "@/lib/abertura";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FormularioInscricao } from "@/components/site/FormularioInscricao";
import { TopoFestival } from "@/components/site/eventos/TopoFestival";
import { buscarDependentes, buscarDocumentos, exigirUsuario } from "@/lib/api/conta";
import { buscarModalidade } from "@/lib/api/conteudo";
import { botao } from "@/lib/estilos";
import { hrefModalidade, SLUG_FESTIVAL } from "@/lib/portal";

export const metadata: Metadata = { title: "Inscrição" };

export default async function PaginaInscricao({ params }: PageProps<"/inscricao/[slug]/[categoria]">) {
  await connection();
  const { slug, categoria } = await params;
  const modalidade = await buscarModalidade(SLUG_FESTIVAL, slug);
  const cat = modalidade?.categorias.find((c) => c.id === categoria);
  if (!modalidade || !cat) notFound();

  const { perfil, token } = await exigirUsuario();
  const [dependentes, documentos] = await Promise.all([buscarDependentes(token), buscarDocumentos(token)]);
  const nomeDoTipo = new Map(documentos.tipos.map((t) => [t.slug, t.nome]));
  const doTitular = documentos.pessoas.find((p) => p.pessoa.tipo === "titular")?.documentos ?? [];
  const naConta = doTitular.filter((d) => d.status !== "RECUSADO").flatMap((d) => nomeDoTipo.get(d.tipoSlug) ?? []);
  // A categoria escolhida decide (a modalidade pode estar aberta em outra categoria); a API confere de novo ao enviar.
  const agora = new Date();
  const aberta = categoriaAbertaAgora(cat, agora);
  const abreEm = !aberta && cat.inscricoesAbertas && cat.abreEm && new Date(cat.abreEm) > agora ? cat.abreEm : null;

  return (
    // A inscrição (por enquanto só do Festival) segue o visual do Festival.
    <div className="tema-festival">
      <TopoFestival
        titulo={cat.inscritos >= cat.vagas ? "Lista de espera" : "Inscrição"}
        subtitulo={`${modalidade.nome}, categoria ${cat.nome}`}
        modalidade={modalidade}
        voltas={[{ href: hrefModalidade(modalidade), rotulo: modalidade.nome }]}
      />
      {aberta ? (
        <FormularioInscricao
          modalidade={modalidade}
          categoria={cat}
          conta={{ nome: perfil.nomeCompleto, email: perfil.email }}
          dependentes={dependentes.map((d) => ({ id: d.id, nome: d.nomeCompleto }))}
          documentosNaConta={naConta}
          volta={`/inscricao/${slug}/${categoria}`}
        />
      ) : (
        <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-16 text-center">
          <h2 className="titulo text-3xl text-roxo">Inscrições {abreEm || modalidade.situacao === "em_breve" ? "ainda não abriram" : "encerradas"}</h2>
          {abreEm && (
            <>
              <p className="text-lg font-bold text-tinta">{textoAbertura(abreEm)}</p>
              <AtualizarNaAbertura abreEm={abreEm} />
            </>
          )}
          <p className="text-tinta-2">Acompanhe a página da modalidade para saber das datas.</p>
          <Link href={hrefModalidade(modalidade)} className={botao("festival")}>
            Ver {modalidade.nome}
          </Link>
        </div>
      )}
    </div>
  );
}
