import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import type { Metadata } from "next";
import Link from "next/link";
import { Foto } from "@/components/ui/Foto";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { exigirUsuario } from "@/lib/api/conta";
import { buscarEventos } from "@/lib/api/conteudo";
import { listarMinhasInscricoes } from "@/lib/api/inscricoes";
import { listarMinhasMatriculas } from "@/lib/api/matriculas";
import { botao, corOnda, cx } from "@/lib/estilos";
import { formatarPrazo, proximoPasso } from "@/lib/inscricao";
import { proximoPassoMatricula } from "@/lib/matricula";
import { agruparPorEvento } from "@/lib/portal";

export const metadata: Metadata = { title: "Minhas inscrições" };

const ENCERRADAS = new Set(["confirmada", "recusada", "cancelada"]);

export default async function PaginaMinhasInscricoes() {
  const { token } = await exigirUsuario();
  const [inscricoes, eventos, matriculas] = await Promise.all([listarMinhasInscricoes(token), buscarEventos(), listarMinhasMatriculas(token)]);
  const total = inscricoes.length + matriculas.length;
  // Inscrições separadas por evento (Festival, Corrida...), na mesma ordem da página de eventos.
  const grupos = agruparPorEvento(inscricoes, (i) => i.eventoSlug, eventos);

  return (
    <section aria-labelledby="titulo-lista" className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-2">
        <h1 id="titulo-lista" className="text-4xl font-bold text-marinho">
          Minhas inscrições
        </h1>
        <span className="text-sm text-tinta-3">
          {total} {total === 1 ? "inscrição" : "inscrições"}
        </span>
      </div>

      {total === 0 && (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-linha bg-white p-6">
          <p className="text-tinta-2">
            Você ainda não tem inscrições. Quando se inscrever num evento, entrar numa equipe pelo link ou matricular alguém numa turma, ela aparece aqui.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/eventos" className={botao("principal", "sm")}>
              Ver eventos
            </Link>
            <Link href="/projetos" className={botao("secundario", "sm")}>
              Ver projetos e escolinhas
            </Link>
          </div>
        </div>
      )}

      {grupos.map(({ evento, itens }) => {
        const aFazer = itens.filter((i) => !ENCERRADAS.has(i.status)).length;
        return (
          <details key={evento.slug} open className="group/evento overflow-hidden rounded-md border border-linha bg-white open:border-marinho/30">
            <summary className="flex cursor-pointer list-none items-center gap-4 p-3 pr-5 transition-colors hover:bg-nevoa sm:gap-5 [&::-webkit-details-marker]:hidden">
              <Foto src={evento.imagem ?? undefined} icone="trofeu" sizes="96px" className="h-16 w-20 shrink-0 rounded-sm sm:h-20 sm:w-28" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-4 w-1 shrink-0 rounded-full" style={{ backgroundColor: evento.identidade?.corPrincipal ?? "var(--color-azul)" }} />
                  <span className="font-placar text-2xl font-bold leading-none text-marinho sm:text-3xl">
                    {evento.nome} {evento.edicao}
                  </span>
                </span>
                <span className="text-sm text-tinta-3">{evento.periodo}</span>
                <span className="text-sm font-semibold text-tinta-2">
                  {itens.length} {itens.length === 1 ? "categoria inscrita" : "categorias inscritas"}
                  {aFazer > 0 ? <span className="text-laranja-escuro">, {aFazer} em andamento</span> : null}
                </span>
              </span>
              <Icone nome="seta" tamanho={22} className="shrink-0 rotate-90 text-tinta-3 transition-transform group-open/evento:-rotate-90" />
            </summary>
            <ul className="flex flex-col gap-3 border-t border-linha bg-nevoa/40 p-3 sm:p-4">
              {itens.map((i) => {
                const m = evento.modalidades.find((x) => x.slug === i.modalidadeSlug);
                const passo = proximoPasso(i);
                return (
                  <li key={i.id}>
                    <article className={cx("flex flex-col gap-3 rounded-lg border border-l-4 border-linha bg-white p-4", m ? corOnda[m.cor].borda : "")}>
                      <div className="flex items-start gap-3">
                        {m && (
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-nevoa text-marinho">
                            <PictogramaModalidade modalidade={m} tamanho={22} />
                          </span>
                        )}
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <h2 className="font-bold leading-snug text-marinho">
                            {i.modalidade}, {i.categoria}
                          </h2>
                          <p className="text-xs text-tinta-3">
                            <span className="font-semibold text-tinta-2">{i.protocolo}</span>
                            {i.equipe && <>, {i.equipe}</>}
                            {m && (
                              <>
                                {" · "}
                                {m.data}, {m.local}
                              </>
                            )}
                          </p>
                        </div>
                        <span className="shrink-0">
                          <StatusSelo status={i.status} />
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:flex-nowrap">
                        <p className="min-w-0 flex-1 text-sm text-tinta-2">
                          <span className="font-semibold text-tinta">{passo.titulo}</span>
                          {i.prazoEm && !i.filaConfirmarAte && <>. Prazo: {formatarPrazo(i.prazoEm)}</>}
                        </p>
                        <Link href={`/minha-conta/inscricoes/${i.id}`} className={cx(botao(passo.urgente ? "principal" : "secundario", "sm"), "shrink-0")}>
                          <Icone nome={passo.urgente ? "seta" : "olho"} tamanho={16} /> {passo.urgente ? "Resolver" : "Ver inscrição"}
                        </Link>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}

      {matriculas.length > 0 && (
        <section aria-labelledby="titulo-matriculas" className="flex flex-col gap-3 rounded-md border border-linha bg-white p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 id="titulo-matriculas" className="font-placar text-2xl font-bold leading-none text-marinho sm:text-3xl">
              Projetos e escolinhas
            </h2>
            <span className="text-sm text-tinta-3">
              {matriculas.length} {matriculas.length === 1 ? "matrícula" : "matrículas"}
            </span>
          </div>
          <ul className="flex flex-col gap-3">
            {matriculas.map((m) => {
              const passo = proximoPassoMatricula(m);
              return (
                <li key={m.id}>
                  <article className="flex flex-col gap-3 rounded-lg border border-l-4 border-linha border-l-azul bg-white p-4">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-nevoa text-marinho">
                        <Icone nome="cracha" tamanho={22} />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <h3 className="font-bold leading-snug text-marinho">
                          {m.projeto}, {m.turma}
                        </h3>
                        <p className="text-xs text-tinta-3">
                          <span className="font-semibold text-tinta-2">{m.protocolo}</span>, {m.aluno}
                          {m.paraDependente ? " (dependente)" : ""}
                        </p>
                      </div>
                      <span className="shrink-0">
                        <StatusSelo status={m.status} />
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:flex-nowrap">
                      <p className="min-w-0 flex-1 text-sm text-tinta-2">
                        <span className="font-semibold text-tinta">{passo.titulo}</span>
                        {m.prazoEm && !m.filaConfirmarAte && <>. Prazo: {formatarPrazo(m.prazoEm)}</>}
                      </p>
                      <Link href={`/minha-conta/matriculas/${m.id}`} className={cx(botao(passo.urgente ? "principal" : "secundario", "sm"), "shrink-0")}>
                        <Icone nome={passo.urgente ? "seta" : "olho"} tamanho={16} /> {passo.urgente ? "Resolver" : "Ver matrícula"}
                      </Link>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </section>
  );
}
