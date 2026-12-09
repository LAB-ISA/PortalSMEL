"use client";

import type { DocumentoAnaliseAdmin, StatusDocumentoPessoa } from "@festival-de-verao/shared-types";
import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import { avaliarDocumentoAdmin } from "@/app/admin/(painel)/acoes-festival";
import { Icone } from "@/components/ui/Icone";
import { DocumentoSelo } from "@/components/ui/Selos";
import { botao, cx } from "@/lib/estilos";
import { acaoDoAtalho, aposSair, areasDosDocumentos, filtrarDocumentos, vizinho } from "@/lib/mesa-documentos";
import type { StatusDocumento } from "@/lib/tipos";

const abas: { id: StatusDocumentoPessoa; rotulo: string }[] = [
  { id: "EM_ANALISE", rotulo: "Para analisar" },
  { id: "APROVADO", rotulo: "Aprovados" },
  { id: "RECUSADO", rotulo: "Recusados" },
];

const motivos = [
  "Arquivo ilegível ou desfocado",
  "Não é o documento pedido",
  "Documento cortado ou sem o verso",
  "Nome não confere com o cadastro",
  "Fora da validade",
  "Falta assinatura",
];

const ROTULO_ESCOPO = {
  PERFIL: "Perfil (reaproveitável)",
  INSCRICAO: "Específico da inscrição",
  MATRICULA: "Específico da matrícula",
} as const;

function mapStatusSelo(status: StatusDocumentoPessoa): StatusDocumento {
  if (status === "APROVADO") return "aprovado";
  if (status === "RECUSADO") return "recusado";
  return "em_analise";
}

function formatarData(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("pt-BR");
}

export function AnaliseDocumentos({ documentos }: { documentos: DocumentoAnaliseAdmin[] }) {
  const [docs, setDocs] = useState(documentos);
  const [aba, setAba] = useState<StatusDocumentoPessoa>("EM_ANALISE");
  const [area, setArea] = useState<string | null>(null);
  const [selId, setSelId] = useState<string | null>(
    documentos.find((d) => d.status === "EM_ANALISE")?.id ?? documentos[0]?.id ?? null,
  );
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState(motivos[0]);
  const [detalhe, setDetalhe] = useState("");
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();
  const campoMotivo = useRef<HTMLSelectElement>(null);

  const areas = areasDosDocumentos(docs);
  const daAba = filtrarDocumentos(docs, aba, area);
  const ids = daAba.map((d) => d.id);
  const sel = docs.find((d) => d.id === selId) ?? null;

  function selecionar(id: string | null) {
    setSelId(id);
    setRecusando(false);
    setDetalhe("");
    if (id) document.getElementById(`doc-${id}`)?.scrollIntoView({ block: "nearest" });
  }

  function trocarFiltro(novaAba: StatusDocumentoPessoa, novaArea: string | null) {
    setAba(novaAba);
    setArea(novaArea);
    selecionar(filtrarDocumentos(docs, novaAba, novaArea)[0]?.id ?? null);
  }

  function decidir(status: "APROVADO" | "RECUSADO") {
    if (!sel) return;
    const motivoFinal = status === "RECUSADO" ? [motivo, detalhe.trim()].filter(Boolean).join(" — ") : undefined;
    setAviso(null);
    iniciar(async () => {
      const res = await avaliarDocumentoAdmin(sel.id, status, motivoFinal);
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: res.erro ?? "Não foi possível salvar a avaliação." });
        return;
      }
      // Se o documento sai da lista que está na tela, a seleção passa para o seguinte.
      const seguinte = status !== aba ? aposSair(ids, sel.id) : sel.id;
      setDocs((x) =>
        x.map((d) =>
          d.id === sel.id ? { ...d, status, motivoRecusa: status === "RECUSADO" ? (motivoFinal ?? null) : null } : d,
        ),
      );
      setAviso({
        tipo: "ok",
        texto: status === "APROVADO" ? `Aprovado: ${sel.tipo} de ${sel.atleta}.` : `Recusado: ${sel.tipo} de ${sel.atleta}.`,
      });
      selecionar(seguinte);
    });
  }

  // Ao abrir a recusa (botão ou tecla R), o foco vai para o motivo.
  useEffect(() => {
    if (recusando) campoMotivo.current?.focus();
  }, [recusando]);

  const aoTeclar = useEffectEvent((e: KeyboardEvent) => {
    if (e.repeat) return;
    const alvo = e.target instanceof HTMLElement ? e.target : null;
    const acao = acaoDoAtalho({
      key: e.key,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      altKey: e.altKey,
      alvo: alvo?.tagName,
      editavel: alvo?.isContentEditable,
    });
    if (!acao) return;
    if (acao === "cancelar") {
      if (recusando) setRecusando(false);
      return;
    }
    if (acao === "proximo" || acao === "anterior") {
      e.preventDefault();
      selecionar(vizinho(ids, selId, acao === "proximo" ? 1 : -1));
      return;
    }
    if (!sel || salvando || recusando) return;
    e.preventDefault();
    if (acao === "aprovar") decidir("APROVADO");
    else setRecusando(true);
  });

  useEffect(() => {
    const ouvir = (e: KeyboardEvent) => aoTeclar(e);
    window.addEventListener("keydown", ouvir);
    return () => window.removeEventListener("keydown", ouvir);
  }, []);

  const urlArquivo = sel ? `/admin/arquivos/documentos/${encodeURIComponent(sel.id)}` : null;
  const ehImagem = sel?.mimeType.startsWith("image/") ?? false;
  const ehPdf = sel?.mimeType === "application/pdf";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div role="tablist" aria-label="Situação dos documentos" className="flex gap-2 overflow-x-auto">
          {abas.map((a) => {
            const n = filtrarDocumentos(docs, a.id, area).length;
            return (
              <button
                key={a.id}
                role="tab"
                type="button"
                aria-selected={aba === a.id}
                onClick={() => trocarFiltro(a.id, area)}
                className={cx(
                  "flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold whitespace-nowrap transition-colors",
                  aba === a.id ? "bg-marinho text-white" : "bg-white text-tinta-2 ring-1 ring-linha hover:bg-nevoa",
                )}
              >
                {a.rotulo}
                <span className={cx("rounded-full px-2 py-0.5 text-xs tabular-nums", aba === a.id ? "bg-white/20" : "bg-nevoa text-tinta-3")}>
                  {n}
                </span>
              </button>
            );
          })}
        </div>
        {areas.length > 1 && (
          <div className="flex flex-col gap-1">
            <label htmlFor="filtro-area" className="text-xs font-bold text-tinta-2">
              Modalidade ou projeto
            </label>
            <select
              id="filtro-area"
              value={area ?? ""}
              onChange={(e) => trocarFiltro(aba, e.target.value || null)}
              className="campo min-w-56 text-sm"
            >
              <option value="">Todos</option>
              {areas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <p className="hidden text-xs text-tinta-3 lg:block">
        Atalhos: <Tecla>A</Tecla> aprovar · <Tecla>R</Tecla> recusar · <Tecla>J</Tecla> próximo · <Tecla>K</Tecla>{" "}
        anterior · <Tecla>Esc</Tecla> cancelar a recusa
      </p>

      {aviso && (
        <p
          role={aviso.tipo === "erro" ? "alert" : "status"}
          className={cx(
            "flex items-center gap-2 rounded-2xl border-2 p-3 text-sm font-semibold",
            aviso.tipo === "erro"
              ? "border-pink-escuro bg-pink-claro text-pink-profundo"
              : "border-turquesa bg-turquesa-claro text-turquesa-profundo",
          )}
        >
          <Icone nome={aviso.tipo === "erro" ? "alerta" : "check"} /> {aviso.texto}
        </p>
      )}

      {daAba.length === 0 ? (
        <div className="cartao p-8 text-center text-sm text-tinta-2">Nenhum documento nesta aba.</div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
          <ul className="flex flex-col gap-2">
            {daAba.map((d) => {
              const ativo = sel?.id === d.id;
              return (
                <li key={d.id} id={`doc-${d.id}`}>
                  <button
                    type="button"
                    aria-current={ativo ? "true" : undefined}
                    onClick={() => selecionar(d.id)}
                    className={cx(
                      "flex w-full flex-col gap-1 rounded-2xl border-2 p-4 text-left transition-colors",
                      ativo ? "border-azul bg-azul-claro/35" : "border-linha bg-white hover:border-borda",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-marinho">{d.tipo}</span>
                      <DocumentoSelo status={mapStatusSelo(d.status)} />
                    </div>
                    <span className="text-sm text-tinta-2">{d.atleta}</span>
                    <span className="text-xs text-tinta-3">
                      {ROTULO_ESCOPO[d.escopo]} · Enviado em {formatarData(d.enviadoEm)}
                    </span>
                    {d.vinculos.length > 0 && (
                      <span className="truncate text-xs font-medium text-azul-escuro">
                        {d.vinculos[0]}
                        {d.vinculos.length > 1 ? ` +${d.vinculos.length - 1}` : ""}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          {sel && urlArquivo ? (
            <section className="cartao flex flex-col gap-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-linha pb-4">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-marinho">{sel.tipo}</h2>
                    <span className="rounded-full bg-nevoa px-2.5 py-0.5 text-xs font-semibold text-tinta-2">
                      {ROTULO_ESCOPO[sel.escopo]}
                    </span>
                  </div>
                  <p className="text-sm text-tinta-2">
                    {sel.atleta} · {sel.nomeArquivo}
                  </p>
                  {sel.vinculos.length > 0 && (
                    <ul className="mt-1 flex flex-wrap gap-1.5">
                      {sel.vinculos.map((v) => (
                        <li key={v} className="rounded-lg bg-azul-claro/45 px-2 py-0.5 text-xs font-semibold text-azul-escuro">
                          {v}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <a href={urlArquivo} target="_blank" rel="noopener noreferrer" className={botao("secundario", "sm")}>
                  <Icone nome="baixar" tamanho={16} /> Abrir arquivo
                </a>
              </div>

              <div className="overflow-hidden rounded-xl border border-linha bg-nevoa">
                {ehImagem ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urlArquivo} alt={`${sel.tipo} de ${sel.atleta}`} className="mx-auto max-h-[420px] w-auto object-contain" />
                ) : ehPdf ? (
                  // <object> mostra o PDF no visualizador do navegador; quando não dá (celular, arquivo com defeito),
                  // aparece o aviso de dentro, em vez de uma caixa em branco.
                  <object data={urlArquivo} type="application/pdf" aria-label={`${sel.tipo} de ${sel.atleta}`} className="block h-[520px] w-full bg-white">
                    <SemPrevia href={urlArquivo} />
                  </object>
                ) : (
                  <SemPrevia href={urlArquivo} />
                )}
              </div>

              {sel.motivoRecusa && (
                <p className="rounded-xl bg-pink-claro p-3 text-sm font-semibold text-pink-profundo">
                  Motivo da recusa: {sel.motivoRecusa}
                </p>
              )}

              {!recusando ? (
                <div className="flex flex-wrap gap-3 border-t border-linha pt-4">
                  <button
                    type="button"
                    aria-keyshortcuts="A"
                    disabled={salvando}
                    onClick={() => decidir("APROVADO")}
                    className={botao("sucesso")}
                  >
                    <Icone nome="check" tamanho={18} /> {salvando ? "Salvando…" : "Aprovar documento"}
                  </button>
                  <button
                    type="button"
                    aria-keyshortcuts="R"
                    disabled={salvando}
                    onClick={() => setRecusando(true)}
                    className={botao("perigo")}
                  >
                    Recusar com motivo
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    decidir("RECUSADO");
                  }}
                  className="flex flex-col gap-3 rounded-2xl border border-pink-escuro bg-pink-claro/40 p-4"
                >
                  <div className="flex flex-col gap-1">
                    <label htmlFor="motivo-recusa" className="text-xs font-bold text-pink-profundo">
                      Motivo principal
                    </label>
                    <select ref={campoMotivo} id="motivo-recusa" value={motivo} onChange={(e) => setMotivo(e.target.value)} className="campo text-sm">
                      {motivos.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="detalhe-recusa" className="text-xs font-bold text-pink-profundo">
                      Observação adicional (opcional)
                    </label>
                    <input
                      id="detalhe-recusa"
                      value={detalhe}
                      onChange={(e) => setDetalhe(e.target.value)}
                      className="campo text-sm"
                      placeholder="Ex.: Reenvie frente e verso em boa iluminação"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="submit" disabled={salvando} className={botao("perigo", "sm")}>
                      {salvando ? "Recusando…" : "Confirmar recusa"}
                    </button>
                    <button type="button" onClick={() => setRecusando(false)} className={botao("fantasma", "sm")}>
                      Cancelar
                    </button>
                  </div>
                </form>
              )}
            </section>
          ) : (
            <div className="cartao flex items-center justify-center p-8 text-sm text-tinta-3">
              Selecione um documento à esquerda para conferir e avaliar.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Tecla de atalho na legenda da mesa. */
function Tecla({ children }: { children: string }) {
  return <kbd className="rounded border border-linha bg-white px-1.5 py-0.5 font-mono text-[11px] text-tinta-2">{children}</kbd>;
}

/** Aviso no lugar da prévia quando o navegador não consegue mostrar o arquivo na tela. */
function SemPrevia({ href }: { href: string }) {
  return (
    <span className="flex h-56 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-tinta-2">
      <Icone nome="documento" tamanho={32} className="text-tinta-3" />
      Não foi possível mostrar o arquivo aqui.
      <a href={href} target="_blank" rel="noopener noreferrer" className={botao("secundario", "sm")}>
        <Icone nome="baixar" tamanho={16} /> Abrir em outra aba
      </a>
    </span>
  );
}
