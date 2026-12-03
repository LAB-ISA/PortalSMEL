"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { DocumentoSelo } from "@/components/ui/Selos";
import { botao, cx, statusDocumento } from "@/lib/estilos";
import type { DocumentoParticipante, StatusDocumento } from "@/lib/tipos";

const ordem: StatusDocumento[] = ["recusado", "pendente", "em_analise", "aprovado"];

export function PainelDocumentos({ documentos, provas }: { documentos: DocumentoParticipante[]; provas: Record<string, string> }) {
  const [docs, setDocs] = useState(documentos);
  const [aviso, setAviso] = useState<string | null>(null);

  function enviar(id: string, arquivo: File | undefined) {
    if (!arquivo) return;
    setDocs((atual) =>
      atual.map((d) => (d.id === id ? { ...d, arquivo: arquivo.name, enviadoEm: "agora", status: "em_analise", motivo: undefined } : d)),
    );
    const doc = docs.find((d) => d.id === id);
    setAviso(`${doc?.tipo ?? "Documento"} enviado. A análise leva até 2 dias úteis e você recebe o resultado por e-mail.`);
  }

  const contagem = ordem.map((s) => ({ status: s, total: docs.filter((d) => d.status === s).length }));
  const atencao = docs.filter((d) => d.status === "recusado" || d.status === "pendente").length;
  const ordenados = [...docs].sort((a, b) => ordem.indexOf(a.status) - ordem.indexOf(b.status));

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {contagem.map(({ status, total }) => {
          const s = statusDocumento[status];
          return (
            <div key={status} className={cx("flex flex-col gap-1 rounded-2xl p-4 ring-1 ring-inset", s.classe)}>
              <dt className="flex items-center gap-1.5 text-xs font-bold">
                <Icone nome={s.icone} tamanho={15} traco={2.2} /> {s.rotulo}
              </dt>
              <dd className="titulo text-3xl text-tinta">{total}</dd>
            </div>
          );
        })}
      </dl>

      <div aria-live="polite">
        {aviso ? (
          <p className="flex items-start gap-3 rounded-2xl border-2 border-turquesa bg-turquesa-claro p-4 text-sm font-semibold text-turquesa-profundo">
            <Icone nome="check" className="mt-0.5 shrink-0" />
            <span className="flex-1">{aviso}</span>
            <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso" className="-m-2 flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/60">
              <Icone nome="fechar" tamanho={18} />
            </button>
          </p>
        ) : atencao > 0 ? (
          <p className="flex items-start gap-3 rounded-2xl border-2 border-pink-escuro bg-pink-claro p-4 text-sm font-semibold text-pink-profundo">
            <Icone nome="alerta" className="mt-0.5 shrink-0" />
            {atencao} {atencao === 1 ? "documento precisa" : "documentos precisam"} de envio para suas inscrições seguirem.
          </p>
        ) : null}
      </div>

      <ul className="flex flex-col gap-4">
        {ordenados.map((d) => {
          const precisa = d.status === "recusado" || d.status === "pendente";
          return (
            <li key={d.id}>
              <article className={cx("flex flex-col gap-4 rounded-3xl border-2 bg-white p-5", precisa ? "border-tinta shadow-solida-sm" : "border-linha")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-areia text-tinta-2">
                      <Icone nome="documento" />
                    </span>
                    <div className="flex flex-col">
                      <h3 className="font-bold">{d.tipo}</h3>
                      <p className="text-sm text-tinta-3">
                        {d.arquivo ? (
                          <>
                            {d.arquivo} · enviado {d.enviadoEm === "agora" ? "agora" : `em ${d.enviadoEm}`}
                          </>
                        ) : (
                          "Nenhum arquivo enviado"
                        )}
                      </p>
                    </div>
                  </div>
                  <DocumentoSelo status={d.status} />
                </div>

                {d.status === "recusado" && d.motivo && (
                  <p className="flex items-start gap-2 rounded-2xl bg-pink-claro p-3 text-sm text-pink-profundo">
                    <Icone nome="alerta" tamanho={18} className="mt-0.5 shrink-0" />
                    <span>
                      <strong>Motivo da recusa:</strong> {d.motivo}
                    </span>
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linha pt-4">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-semibold text-tinta-3">Usado em:</span>
                    {d.inscricoes.map((id) => (
                      <span key={id} className="rounded-full bg-areia px-2 py-1 font-semibold text-tinta-2">
                        {provas[id]}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {d.arquivo && (
                      <button type="button" className={botao("fantasma", "sm")}>
                        <Icone nome="olho" tamanho={16} /> Ver arquivo
                      </button>
                    )}
                    {d.status !== "aprovado" && (
                      <label
                        className={cx(
                          botao(precisa ? "principal" : "secundario", "sm"),
                          "cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-turquesa",
                        )}
                      >
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          className="sr-only"
                          onChange={(e) => enviar(d.id, e.target.files?.[0])}
                        />
                        <Icone nome="upload" tamanho={16} />
                        {d.status === "recusado" ? "Reenviar arquivo" : d.status === "pendente" ? "Enviar arquivo" : "Substituir"}
                      </label>
                    )}
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
