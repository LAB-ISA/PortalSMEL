import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icone } from "@/components/ui/Icone";
import { QrFicticio } from "@/components/ui/QrFicticio";
import { DocumentoSelo, StatusSelo } from "@/components/ui/Selos";
import { TopoPagina } from "@/components/ui/Topo";
import { botao, cx } from "@/lib/estilos";
import { buscarCategoria, documentosDaInscricao, inscricaoPorId, minhasInscricoes } from "@/lib/dados";
import type { MembroEquipe, StatusInscricao } from "@/lib/tipos";
import { hrefModalidade } from "@/lib/portal";

export function generateStaticParams() {
  return minhasInscricoes.map((i) => ({ id: i.id }));
}

export async function generateMetadata({ params }: PageProps<"/minha-conta/inscricoes/[id]">): Promise<Metadata> {
  const { id } = await params;
  const i = inscricaoPorId(id);
  return { title: i ? `Inscrição ${i.protocolo}` : "Inscrição" };
}

const explicacao: Partial<Record<StatusInscricao, { texto: string; classe: string }>> = {
  confirmada: {
    texto: "Sua vaga está garantida. No dia da prova, mostre o QR code e um documento com foto na tenda de check-in.",
    classe: "border-turquesa bg-turquesa-claro text-turquesa-profundo",
  },
  pendente_documentos: {
    texto: "Um documento foi recusado. Envie um novo arquivo para a inscrição voltar para a análise.",
    classe: "border-pink-escuro bg-pink-claro text-pink-profundo",
  },
  aguardando_equipe: {
    texto: "A inscrição só segue para análise quando toda a equipe aceitar o convite e cada menor de idade tiver a autorização do responsável.",
    classe: "border-amarelo bg-amarelo-claro text-amarelo-profundo",
  },
  lista_espera: {
    texto: "A categoria está lotada. Se uma vaga abrir, você recebe um e-mail e tem 48 horas para confirmar.",
    classe: "border-borda bg-areia text-tinta-2",
  },
};

const situacaoMembro: Record<MembroEquipe["situacao"], { rotulo: string; classe: string; icone: "check" | "email" | "escudo" }> = {
  confirmado: { rotulo: "Confirmou", classe: "bg-turquesa-claro text-turquesa-profundo", icone: "check" },
  convite_enviado: { rotulo: "Convite enviado", classe: "bg-amarelo-claro text-amarelo-profundo", icone: "email" },
  falta_autorizacao: { rotulo: "Falta autorização do responsável", classe: "bg-laranja-claro text-laranja-profundo", icone: "escudo" },
};

export default async function PaginaInscricaoDetalhe({ params }: PageProps<"/minha-conta/inscricoes/[id]">) {
  const { id } = await params;
  const i = inscricaoPorId(id);
  if (!i) notFound();
  const achado = buscarCategoria(i.modalidadeSlug, i.categoriaId);
  if (!achado) notFound();
  const { modalidade: m, categoria: c } = achado;
  const docs = documentosDaInscricao(i.id);
  const info = explicacao[i.status];
  const confirmada = i.status === "confirmada";

  return (
    <>
      <TopoPagina
        titulo={`${m.nome} · ${c.nome}`}
        trilha={[{ href: "/minha-conta", rotulo: "Minhas inscrições" }]}
        subtitulo={
          <span className="flex flex-wrap items-center gap-3">
            <StatusSelo status={i.status} />
            <span>
              Protocolo <strong>{i.protocolo}</strong> · feita em {i.criadaEm}
            </span>
          </span>
        }
      />

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-8">
          {info && (
            <p className={cx("flex items-start gap-3 rounded-3xl border-2 p-5 text-sm font-semibold", info.classe)}>
              <Icone nome={confirmada ? "check" : "alerta"} className="mt-0.5 shrink-0" />
              {info.texto}
            </p>
          )}

          <section aria-labelledby="titulo-andamento" className="flex flex-col gap-4">
            <h2 id="titulo-andamento" className="titulo text-3xl text-roxo">
              Andamento
            </h2>
            <ol className="relative flex flex-col gap-0">
              {i.linhaDoTempo.map((e, k) => {
                const ultimo = k === i.linhaDoTempo.length - 1;
                return (
                  <li key={k} className="relative flex gap-4 pb-6 last:pb-0">
                    {!ultimo && (
                      <span aria-hidden className={cx("absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5", e.feito ? "bg-turquesa" : "bg-borda")} />
                    )}
                    <span
                      className={cx(
                        "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-2",
                        e.feito ? "bg-turquesa text-tinta ring-tinta" : "bg-white text-tinta-3 ring-borda",
                      )}
                    >
                      {e.feito ? <Icone nome="check" tamanho={16} traco={2.6} /> : <span className="h-2 w-2 rounded-full bg-borda" />}
                    </span>
                    <div className="flex flex-col pt-1">
                      <span className={cx("font-bold", !e.feito && "text-tinta-3")}>{e.titulo}</span>
                      {e.descricao && <span className="text-sm text-tinta-2">{e.descricao}</span>}
                      <span className="text-xs font-semibold text-tinta-3">{e.feito ? e.data : "A fazer"}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {i.equipe && (
            <section aria-labelledby="titulo-equipe" className="flex flex-col gap-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 id="titulo-equipe" className="titulo text-3xl text-roxo">
                  {m.formato === "dupla" ? "Dupla" : "Equipe"}
                </h2>
                <span className="text-sm text-tinta-3">
                  {i.equipe.nome} · {i.equipe.membros.filter((x) => x.situacao === "confirmado").length} de {i.equipe.membros.length} já confirmaram
                </span>
              </div>
              <ul className="flex flex-col divide-y divide-linha overflow-hidden rounded-3xl border-2 border-tinta bg-white">
                {i.equipe.membros.map((p) => {
                  const s = situacaoMembro[p.situacao];
                  const soEmail = p.nome === p.email;
                  return (
                    <li key={p.email} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:gap-3">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span className={cx("titulo flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-2 ring-tinta", soEmail ? "bg-areia text-tinta-3" : "bg-amarelo")}>
                          {soEmail ? <Icone nome="email" tamanho={18} /> : p.nome[0]}
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="flex flex-wrap items-center gap-2 font-bold">
                            {soEmail ? "Aguardando cadastro" : p.nome}
                            {p.capitao && <span className="rounded-full bg-roxo px-2 py-0.5 text-xs font-bold text-white">{m.formato === "dupla" ? "Responsável" : c.genero === "feminino" ? "Capitã" : "Capitão"}</span>}
                          </span>
                          <span className="truncate text-sm text-tinta-3">{p.email}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pl-[52px] sm:pl-0">
                        <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", s.classe)}>
                          <Icone nome={s.icone} tamanho={14} traco={2.2} /> {s.rotulo}
                        </span>
                        {p.situacao === "convite_enviado" && (
                          <button type="button" className={botao("fantasma", "sm")}>
                            <Icone nome="email" tamanho={16} /> Reenviar
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {i.status === "aguardando_equipe" && (
                <div className="flex flex-wrap gap-3">
                  <button type="button" className={botao("secundario", "sm")}>
                    <Icone nome="compartilhar" tamanho={16} /> Copiar link do convite
                  </button>
                  <button type="button" className={botao("fantasma", "sm")}>
                    <Icone nome="mais" tamanho={16} /> Convidar outra atleta
                  </button>
                </div>
              )}
            </section>
          )}

          <section aria-labelledby="titulo-docs" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 id="titulo-docs" className="titulo text-3xl text-roxo">
                Documentos desta inscrição
              </h2>
              <Link href="/minha-conta/documentos" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-pink-escuro hover:underline">
                Gerenciar documentos <Icone nome="seta" tamanho={16} />
              </Link>
            </div>
            <ul className="flex flex-col gap-2">
              {docs.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-areia p-4">
                  <Icone nome="documento" className="shrink-0 text-tinta-3" />
                  <span className="flex-1 font-semibold">{d.tipo}</span>
                  <DocumentoSelo status={d.status} />
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-tinta bg-white p-5 text-center shadow-solida-sm">
            <h2 className="text-lg font-bold">QR code de check-in</h2>
            {confirmada ? (
              <>
                <QrFicticio texto={i.protocolo} tamanho={184} />
                <p className="text-sm text-tinta-2">
                  Protocolo <strong>{i.protocolo}</strong>
                </p>
                <div className="flex w-full gap-2">
                  <button type="button" className={cx(botao("principal", "sm"), "flex-1")}>
                    <Icone nome="baixar" tamanho={16} /> Baixar
                  </button>
                  <button type="button" className={cx(botao("secundario", "sm"), "flex-1")}>
                    <Icone nome="imprimir" tamanho={16} /> Imprimir
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex h-[184px] w-[184px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-borda bg-areia-2 text-tinta-3">
                  <Icone nome="cracha" tamanho={36} />
                  <span className="px-4 text-xs font-semibold">Liberado quando a inscrição for confirmada</span>
                </div>
              </>
            )}
          </div>

          <dl className="flex flex-col gap-3 rounded-3xl bg-areia p-5 text-sm">
            {[
              { icone: "calendario" as const, rotulo: "Data", valor: m.data },
              { icone: "relogio" as const, rotulo: "Horário", valor: m.horario },
              { icone: "pino" as const, rotulo: "Local", valor: m.local },
            ].map((d) => (
              <div key={d.rotulo} className="flex items-start gap-3">
                <Icone nome={d.icone} tamanho={18} className="mt-0.5 shrink-0 text-pink-escuro" />
                <div>
                  <dt className="text-tinta-3">{d.rotulo}</dt>
                  <dd className="font-semibold">{d.valor}</dd>
                </div>
              </div>
            ))}
          </dl>

          <Link href={hrefModalidade(m)} className={botao("secundario", "sm")}>
            Ver regulamento e categorias
          </Link>
          <button type="button" className={botao("perigo", "sm")}>
            Cancelar inscrição
          </button>
          <p className="ajuda text-center">Ao cancelar, a vaga vai para o primeiro da lista de espera.</p>
        </aside>
      </div>
    </>
  );
}
