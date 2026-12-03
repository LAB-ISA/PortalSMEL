"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { DocumentoSelo } from "@/components/ui/Selos";
import { botao, cx } from "@/lib/estilos";
import type { DocumentoAnalise, StatusDocumento } from "@/lib/tipos";

const abas: { id: StatusDocumento; rotulo: string }[] = [
  { id: "em_analise", rotulo: "Para analisar" },
  { id: "aprovado", rotulo: "Aprovados" },
  { id: "recusado", rotulo: "Recusados" },
];

const motivos = [
  "Arquivo ilegível ou desfocado",
  "Documento cortado ou sem o verso",
  "Nome não confere com o cadastro",
  "Fora da validade",
  "Falta assinatura",
];

const conferencia = ["Arquivo legível", "Nome confere com o cadastro", "Dentro da validade", "Assinatura presente"];

export function AnaliseDocumentos({ documentos, provas }: { documentos: DocumentoAnalise[]; provas: Record<string, string> }) {
  const [docs, setDocs] = useState(documentos);
  const [aba, setAba] = useState<StatusDocumento>("em_analise");
  const [selId, setSelId] = useState<string | null>(documentos.find((d) => d.status === "em_analise")?.id ?? null);
  const [foco, setFoco] = useState<"lista" | "documento">("lista");
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState(motivos[0]);
  const [mensagem, setMensagem] = useState("");
  const [checks, setChecks] = useState<boolean[]>(conferencia.map(() => false));
  const [aviso, setAviso] = useState<string | null>(null);

  const daAba = docs.filter((d) => d.status === aba);
  const sel = docs.find((d) => d.id === selId) ?? null;

  function selecionar(id: string) {
    setSelId(id);
    setFoco("documento");
    setRecusando(false);
    setChecks(conferencia.map(() => false));
  }

  function decidir(status: StatusDocumento, texto?: string) {
    if (!sel) return;
    const restantes = docs.filter((d) => d.status === "em_analise" && d.id !== sel.id);
    setDocs((x) => x.map((d) => (d.id === sel.id ? { ...d, status, motivo: texto } : d)));
    setAviso(
      status === "aprovado"
        ? `Aprovado: ${sel.tipo} de ${sel.atleta}.`
        : status === "recusado"
          ? `Recusado: ${sel.tipo} de ${sel.atleta}. Avisamos por e-mail.`
          : `${sel.tipo} de ${sel.atleta} voltou para análise.`,
    );
    setRecusando(false);
    setChecks(conferencia.map(() => false));
    if (aba === "em_analise" && restantes[0]) setSelId(restantes[0].id);
    else setSelId(null);
    setFoco("lista");
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Situação dos documentos" className="flex gap-2 overflow-x-auto">
        {abas.map((a) => {
          const n = docs.filter((d) => d.status === a.id).length;
          return (
            <button
              key={a.id}
              role="tab"
              type="button"
              aria-selected={aba === a.id}
              onClick={() => {
                setAba(a.id);
                setSelId(docs.find((d) => d.status === a.id)?.id ?? null);
                setFoco("lista");
                setRecusando(false);
              }}
              className={cx(
                "flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 px-4 text-sm font-bold",
                aba === a.id ? "border-tinta bg-tinta text-white" : "border-linha bg-white text-tinta-2 hover:border-borda",
              )}
            >
              {a.rotulo}
              <span className={cx("rounded-full px-1.5 text-xs", aba === a.id ? "bg-amarelo text-tinta" : "bg-areia")}>{n}</span>
            </button>
          );
        })}
      </div>

      {aviso && (
        <p role="status" className="flex items-center gap-3 rounded-2xl border-2 border-turquesa bg-turquesa-claro p-3 text-sm font-semibold text-turquesa-profundo">
          <Icone nome="check" /> <span className="flex-1">{aviso}</span>
          <button type="button" aria-label="Fechar aviso" onClick={() => setAviso(null)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/60">
            <Icone nome="fechar" tamanho={16} />
          </button>
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
        <ul className={cx("flex-col gap-2", foco === "documento" ? "hidden lg:flex" : "flex")}>
          {daAba.length === 0 && (
            <li className="rounded-3xl border border-linha bg-white p-8 text-center text-sm text-tinta-3">
              <Icone nome="joinha" tamanho={28} className="mx-auto mb-2 text-turquesa-escuro" />
              Nada por aqui. Fila em dia!
            </li>
          )}
          {daAba.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => selecionar(d.id)}
                aria-current={d.id === selId ? "true" : undefined}
                className={cx(
                  "flex w-full items-start gap-3 rounded-2xl border-2 bg-white p-4 text-left",
                  d.id === selId ? "border-pink-escuro shadow-solida-sm" : "border-linha hover:border-borda",
                )}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-areia text-tinta-2">
                  <Icone nome={d.tipo.startsWith("Autorização") ? "escudo" : "documento"} tamanho={20} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2 font-bold">
                    {d.atleta}
                    {d.idade < 18 && <span className="rounded-full bg-laranja-claro px-1.5 py-0.5 text-[0.7rem] font-bold text-laranja-profundo">Menor</span>}
                  </span>
                  <span className="truncate text-sm text-tinta-2">{d.tipo}</span>
                  <span className="text-xs text-tinta-3">Enviado {d.enviadoEm}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        <section aria-label="Documento selecionado" className={cx("min-w-0 flex-col gap-4 rounded-3xl border border-linha bg-white p-5", foco === "lista" ? "hidden lg:flex" : "flex")}>
          {!sel ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center text-tinta-3">
              <Icone nome="documento" tamanho={36} />
              <p>Escolha um documento na fila.</p>
            </div>
          ) : (
            <>
              <button type="button" onClick={() => setFoco("lista")} className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold text-tinta-2 lg:hidden">
                <Icone nome="seta" tamanho={16} className="rotate-180" /> Voltar à fila
              </button>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h2 className="titulo text-3xl leading-tight">{sel.tipo}</h2>
                  <p className="text-sm text-tinta-2">
                    <strong>{sel.atleta}</strong>, {sel.idade} anos · {provas[sel.categoriaId]}
                  </p>
                  <p className="text-xs text-tinta-3">Enviado {sel.enviadoEm}</p>
                </div>
                <DocumentoSelo status={sel.status} />
              </div>

              <div className="grid gap-4 xl:grid-cols-[1fr_260px]">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-areia px-3 py-1.5 text-sm">
                    <span className="truncate font-semibold">{sel.arquivo}</span>
                    <span className="flex gap-1">
                      <button type="button" aria-label="Ampliar" className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white">
                        <Icone nome="busca" tamanho={18} />
                      </button>
                      <button type="button" aria-label="Baixar" className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white">
                        <Icone nome="baixar" tamanho={18} />
                      </button>
                    </span>
                  </div>
                  {/* Documento de mentira para dar a ideia do visualizador */}
                  <div className="flex aspect-[3/4] max-h-[520px] w-full flex-col gap-3 self-center rounded-xl border border-linha bg-[repeating-linear-gradient(0deg,#faf8f5,#faf8f5_22px,#f3efe9_22px,#f3efe9_23px)] p-6 shadow-inner sm:p-10">
                    <span className="h-4 w-2/3 rounded bg-tinta/80" />
                    <span className="h-2.5 w-1/2 rounded bg-tinta-3/50" />
                    <span className="mt-4 h-2.5 w-full rounded bg-tinta-3/30" />
                    <span className="h-2.5 w-11/12 rounded bg-tinta-3/30" />
                    <span className="h-2.5 w-full rounded bg-tinta-3/30" />
                    <span className="h-2.5 w-4/5 rounded bg-tinta-3/30" />
                    <span className="h-2.5 w-full rounded bg-tinta-3/30" />
                    <span className="h-2.5 w-2/3 rounded bg-tinta-3/30" />
                    <div className="mt-auto flex items-end justify-between gap-4">
                      <svg viewBox="0 0 120 40" className="h-10 w-28 text-tinta" aria-hidden>
                        <path d="M4 30 C20 4, 30 40, 44 18 S70 30, 80 12 S104 30, 116 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      </svg>
                      <span className="rotate-[-8deg] rounded-lg border-2 border-roxo/60 px-2 py-1 text-[0.65rem] font-bold uppercase text-roxo/70">Documento fictício</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  <fieldset className="flex flex-col gap-2">
                    <legend className="mb-2 text-sm font-bold">Conferência</legend>
                    {conferencia.map((c, k) => (
                      <label key={c} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-linha px-3 text-sm">
                        <input
                          type="checkbox"
                          checked={checks[k]}
                          onChange={(e) => setChecks((x) => x.map((v, j) => (j === k ? e.target.checked : v)))}
                          className="h-5 w-5 accent-turquesa-escuro"
                          disabled={sel.status !== "em_analise"}
                        />
                        {c}
                      </label>
                    ))}
                  </fieldset>

                  {sel.status === "em_analise" ? (
                    recusando ? (
                      <form
                        className="flex flex-col gap-3 rounded-2xl border-2 border-pink-escuro bg-pink-claro p-4"
                        onSubmit={(e) => {
                          e.preventDefault();
                          decidir("recusado", mensagem.trim() ? `${motivo}. ${mensagem.trim()}` : motivo);
                        }}
                      >
                        <fieldset className="flex flex-col gap-1">
                          <legend className="mb-2 text-sm font-bold text-pink-profundo">Motivo da recusa</legend>
                          {motivos.map((m) => (
                            <label key={m} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
                              <input type="radio" name="motivo" checked={motivo === m} onChange={() => setMotivo(m)} className="h-4 w-4 accent-pink-escuro" />
                              {m}
                            </label>
                          ))}
                        </fieldset>
                        <label htmlFor="msg" className="text-sm font-bold text-pink-profundo">
                          Mensagem para o atleta (opcional)
                        </label>
                        <textarea id="msg" rows={3} value={mensagem} onChange={(e) => setMensagem(e.target.value)} className="campo bg-white py-2 text-sm" placeholder="Ex.: envie uma foto com o CRM visível." />
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setRecusando(false)} className={cx(botao("fantasma", "sm"), "flex-1")}>
                            Voltar
                          </button>
                          <button type="submit" className={cx(botao("principal", "sm"), "flex-1")}>
                            Enviar recusa
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-col gap-2">
                        <button type="button" onClick={() => decidir("aprovado")} className={botao("sucesso")}>
                          <Icone nome="check" tamanho={18} /> Aprovar
                        </button>
                        <button type="button" onClick={() => setRecusando(true)} className={botao("perigo")}>
                          <Icone nome="fechar" tamanho={18} /> Recusar
                        </button>
                        <p className="ajuda">A decisão chega por e-mail para o atleta{sel.idade < 18 ? " e o responsável" : ""}.</p>
                      </div>
                    )
                  ) : (
                    <div className="flex flex-col gap-2">
                      {sel.motivo && (
                        <p className="rounded-2xl bg-pink-claro p-3 text-sm text-pink-profundo">
                          <strong>Motivo:</strong> {sel.motivo}
                        </p>
                      )}
                      <button type="button" onClick={() => decidir("em_analise")} className={botao("secundario", "sm")}>
                        Voltar para análise
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
