import type { MatriculaAdmin, StatusMatricula } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoAdmin, Indicador, SemDados } from "@/components/admin/CabecalhoAdmin";
import { CancelarMatricula } from "@/components/admin/CancelarMatricula";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { exigirAdmin } from "@/lib/api/admin";
import { listarMatriculasDoProjeto } from "@/lib/api/matriculas";
import { buscarProjetoAdmin } from "@/lib/api/painel";
import { formatarDataIso } from "@/lib/conta";
import { botao, statusInscricao } from "@/lib/estilos";
import { formatarPrazo } from "@/lib/inscricao";

export const metadata: Metadata = { title: "Matrículas" };

const STATUS: StatusMatricula[] = ["pendente_documentos", "em_analise", "confirmada", "lista_espera", "cancelada"];

function documentos(m: MatriculaAdmin): string {
  if (!m.documentos.length) return "Não pede";
  const aprovados = m.documentos.filter((d) => d.status === "aprovado").length;
  const faltam = m.documentos.filter((d) => d.status === "pendente" || d.status === "recusado").length;
  return faltam ? `Faltam ${faltam} de ${m.documentos.length}` : `${aprovados} de ${m.documentos.length} aprovados`;
}

function detalheStatus(m: MatriculaAdmin): string | null {
  if (m.filaConfirmarAte && m.status !== "cancelada") return `Vaga oferecida até ${formatarPrazo(m.filaConfirmarAte)}`;
  if (m.posicaoEspera) return `Posição ${m.posicaoEspera} na fila`;
  if (m.prazoEm) return `Prazo: ${formatarPrazo(m.prazoEm)}`;
  return null;
}

/** Matrículas das turmas de um projeto, com filtro por turma e situação (mesmo padrão da lista de inscrições). */
export default async function PaginaMatriculasProjeto({
  params,
  searchParams,
}: PageProps<"/admin/projetos/[projeto]/matriculas">) {
  const { projeto: slug } = await params;
  const filtros = await searchParams;
  const { token } = await exigirAdmin();
  const projeto = await buscarProjetoAdmin(token, slug);
  if (!projeto) notFound();
  const matriculas = await listarMatriculasDoProjeto(token, projeto.slug);

  const turmaFiltro = typeof filtros.turma === "string" && projeto.turmas.some((t) => t.id === filtros.turma) ? filtros.turma : "";
  const statusFiltro = typeof filtros.status === "string" && (STATUS as string[]).includes(filtros.status) ? (filtros.status as StatusMatricula) : "";
  const lista = matriculas.filter((m) => (!turmaFiltro || m.turmaId === turmaFiltro) && (!statusFiltro || m.status === statusFiltro));
  const ativas = matriculas.filter((m) => m.status !== "cancelada");
  const contar = (s: StatusMatricula) => ativas.filter((m) => m.status === s).length;

  return (
    <>
      <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1.5 text-sm text-tinta-2">
        <Link href="/admin" className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-azul hover:underline">
          <Icone nome="seta" tamanho={16} className="rotate-180" /> Eventos e projetos
        </Link>
        <Icone nome="seta" tamanho={13} className="text-tinta-3" />
        <Link href={`/admin/projetos/${projeto.slug}`} className="inline-flex min-h-10 items-center font-semibold text-azul hover:underline">
          {projeto.nome}
        </Link>
        <Icone nome="seta" tamanho={13} className="text-tinta-3" />
        <span aria-current="page" className="font-semibold text-tinta">
          Matrículas
        </span>
      </nav>
      <CabecalhoAdmin rotuloAcima={projeto.nome} titulo="Matrículas" descricao="Quem se matriculou em cada turma, a situação dos documentos e a lista de espera." />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Indicador rotulo="Confirmadas" valor={String(contar("confirmada"))} tom="bom" />
        <Indicador rotulo="Documentos em análise" valor={String(contar("em_analise"))} tom={contar("em_analise") ? "atencao" : "neutro"} />
        <Indicador rotulo="Faltam documentos" valor={String(contar("pendente_documentos"))} />
        <Indicador rotulo="Na lista de espera" valor={String(contar("lista_espera"))} />
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="filtro-turma" className="text-xs font-semibold text-tinta-3">
            Turma
          </label>
          <select id="filtro-turma" name="turma" defaultValue={turmaFiltro} className="campo min-h-11 py-2 text-sm">
            <option value="">Todas</option>
            {projeto.turmas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="filtro-status" className="text-xs font-semibold text-tinta-3">
            Situação
          </label>
          <select id="filtro-status" name="status" defaultValue={statusFiltro} className="campo min-h-11 py-2 text-sm">
            <option value="">Todas</option>
            {STATUS.map((s) => (
              <option key={s} value={s}>
                {statusInscricao[s].rotulo}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={botao("secundario", "sm")}>
          Filtrar
        </button>
      </form>

      {lista.length === 0 ? (
        <SemDados
          titulo={matriculas.length ? "Nenhuma matrícula com esses filtros" : "Ainda sem matrículas"}
          texto={matriculas.length ? "Troque a turma ou a situação para ver as outras." : "Quando alguém se matricular pelo site, aparece aqui."}
        />
      ) : (
        <section className="cartao flex flex-col gap-4 p-5">
          <div tabIndex={0} role="region" aria-label="Matrículas (role para o lado)" className="relative -mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[1000px] text-sm">
              <thead>
                <tr className="border-b border-linha text-left text-tinta-3">
                  <th scope="col" className="py-2 font-semibold">Protocolo</th>
                  <th scope="col" className="py-2 font-semibold">Aluno</th>
                  <th scope="col" className="py-2 font-semibold">Turma</th>
                  <th scope="col" className="py-2 font-semibold">Responsável</th>
                  <th scope="col" className="py-2 font-semibold">Situação</th>
                  <th scope="col" className="py-2 font-semibold">Documentos</th>
                  <th scope="col" className="py-2 text-right font-semibold">Data</th>
                  <th scope="col" className="py-2 pl-3 font-semibold">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {lista.map((m) => {
                  const detalhe = detalheStatus(m);
                  return (
                    <tr key={m.id} className="border-b border-linha align-top last:border-0">
                      <td className="whitespace-nowrap py-3 pr-3 font-semibold tabular-nums">{m.protocolo}</td>
                      <td className="py-3 pr-3">
                        <span className="font-semibold">{m.aluno}</span>
                        <span className="block text-xs text-tinta-3">
                          {m.idade} anos{m.paraDependente ? " · dependente" : ""}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-tinta-2">{m.turma}</td>
                      <td className="py-3 pr-3">
                        {m.responsavel}
                        <span className="block text-xs text-tinta-3">
                          {m.responsavelEmail}
                          {m.responsavelTelefone ? ` · ${m.responsavelTelefone}` : ""}
                        </span>
                      </td>
                      <td className="py-3 pr-3">
                        <StatusSelo status={m.status} />
                        {detalhe && <span className="mt-1 block text-xs text-tinta-3">{detalhe}</span>}
                      </td>
                      <td className="py-3 pr-3 text-tinta-2">{documentos(m)}</td>
                      <td className="py-3 text-right tabular-nums text-tinta-3">{formatarDataIso(m.criadaEm)}</td>
                      <td className="py-3 pl-3 text-right">
                        {m.status !== "cancelada" && <CancelarMatricula projetoSlug={projeto.slug} id={m.id} protocolo={m.protocolo} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-tinta-3">
            A análise dos documentos fica em{" "}
            <Link href="/admin/documentos" className="font-semibold text-azul hover:underline">
              Documentos do portal
            </Link>
            .
          </p>
        </section>
      )}
    </>
  );
}
