"use client";

import { useActionState, useRef, useState } from "react";
import { enviarDocumento } from "@/app/(site)/minha-conta/acoes";
import { BotaoCamera } from "@/components/ui/BotaoCamera";
import { Icone } from "@/components/ui/Icone";
import { DocumentoSelo } from "@/components/ui/Selos";
import { formatarMb } from "@/lib/documentos";
import { podeSerFoto } from "@/lib/foto-documento";
import { prepararArquivos } from "@/lib/reduzir-foto";
import { botao, cx, statusDocumento } from "@/lib/estilos";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import type { DocumentoParticipante, StatusDocumento } from "@/lib/tipos";

const ordem: StatusDocumento[] = ["recusado", "pendente", "em_analise", "aprovado"];
const ACEITOS = ".pdf,.jpg,.jpeg,.png,.webp";

/** Uma linha do painel: dados do documento, link do arquivo e o envio (o arquivo sobe assim que é escolhido). */
function LinhaDocumento({
  doc,
  dependenteId,
  limiteBytes,
  provas,
  aoResponder,
}: {
  doc: DocumentoParticipante;
  dependenteId?: string;
  limiteBytes: number;
  provas: Record<string, string>;
  aoResponder: (estado: EstadoFormulario) => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [, acao, enviando] = useActionState(async (anterior: EstadoFormulario, dados: FormData) => {
    const novo = await enviarDocumento(anterior, await prepararArquivos(dados));
    aoResponder({ ...novo, mensagem: novo.ok ? `${doc.tipo}: ${novo.mensagem}` : undefined, erro: novo.erro ? `${doc.tipo}: ${novo.erro}` : undefined });
    return novo;
  }, estadoInicial);

  const alerta = doc.exigido && (doc.status === "recusado" || doc.status === "pendente");
  const naoExigidoPendente = doc.status === "pendente" && !doc.exigido;

  function escolher(arquivo: File | undefined) {
    if (!arquivo) return;
    // Barrado aqui para o arquivo grande nem sair do navegador (o servidor do Next recusaria antes da mensagem).
    // Foto grande passa: ela é reduzida antes de sair do navegador.
    if (arquivo.size > limiteBytes && !podeSerFoto(arquivo.type)) {
      aoResponder({ erro: `${doc.tipo}: o arquivo passa do limite de ${formatarMb(limiteBytes)}. Envie um arquivo menor.` });
      if (form.current) form.current.reset();
      return;
    }
    form.current?.requestSubmit();
  }

  // Uma linha só de estado, no lugar do "Nenhum arquivo enviado" repetido: o selo ao lado já diz o status.
  const estado =
    doc.status === "pendente"
      ? "Falta enviar"
      : doc.status === "recusado"
        ? "Recusado: envie um arquivo novo"
        : doc.status === "em_analise"
          ? `Enviado em ${doc.enviadoEm ?? "—"} · aguardando análise`
          : `Aprovado · enviado em ${doc.enviadoEm ?? "—"}`;
  const rotuloEnvio = enviando ? "Enviando…" : doc.status === "recusado" ? "Enviar novamente" : doc.status === "pendente" ? "Enviar arquivo" : "Substituir";

  return (
    <li>
      <article className={cx("flex flex-col gap-3 rounded-md border bg-white p-4 sm:p-5", alerta ? "border-2 border-tinta" : "border-linha")}>
        <div className="flex flex-col gap-4">
          {/* Ícone, nome e estado; o selo fica sempre no mesmo lugar, logo depois do nome. */}
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-nevoa text-tinta-2">
              <Icone nome="documento" />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h3 className="font-bold">{doc.tipo}</h3>
                {naoExigidoPendente ? (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm bg-nevoa px-2 py-0.5 text-xs font-bold text-tinta-2 ring-1 ring-inset ring-linha">
                    {statusDocumento.pendente.rotulo}
                  </span>
                ) : (
                  <DocumentoSelo status={doc.status} />
                )}
              </div>
              <p className="text-sm text-tinta-2">{estado}</p>
              {doc.arquivo && <p className="truncate text-xs text-tinta-3">{doc.arquivo}</p>}
            </div>
          </div>

          {/* Ações embaixo, alinhadas à direita; no celular, em largura total. */}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end [&_a]:whitespace-nowrap [&_label]:whitespace-nowrap [&_button]:whitespace-nowrap">
            {doc.arquivo && (
              <a href={`/arquivos/documentos/${encodeURIComponent(doc.id)}`} target="_blank" rel="noopener" className={cx(botao("fantasma", "sm"), "max-sm:w-full")}>
                <Icone nome="olho" tamanho={16} /> Ver arquivo
              </a>
            )}
            {doc.status !== "aprovado" && (
              <form ref={form} action={acao} className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <input type="hidden" name="tipoSlug" value={doc.tipoSlug} />
                {dependenteId && <input type="hidden" name="dependenteId" value={dependenteId} />}
                <input type="hidden" name="limiteBytes" value={limiteBytes} />
                <label
                  className={cx(
                    botao(doc.status === "pendente" || doc.status === "recusado" ? "principal" : "secundario", "sm"),
                    "cursor-pointer max-sm:w-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-azul",
                    enviando && "pointer-events-none opacity-60",
                  )}
                >
                  <input
                    type="file"
                    name="arquivo"
                    accept={ACEITOS}
                    className="sr-only"
                    disabled={enviando}
                    aria-label={`${rotuloEnvio}: ${doc.tipo}`}
                    onChange={(e) => escolher(e.target.files?.[0])}
                  />
                  <Icone nome="upload" tamanho={16} />
                  {rotuloEnvio}
                </label>
                <BotaoCamera nome="arquivo_camera" descricao={doc.tipo} desativado={enviando} aoEscolher={escolher} className="max-sm:w-full" />
              </form>
            )}
          </div>
        </div>

        {doc.status === "recusado" && doc.motivo && (
          <p className="flex items-start gap-2 rounded-md bg-pink-claro p-3 text-sm text-pink-profundo">
            <Icone nome="alerta" tamanho={18} className="mt-0.5 shrink-0" />
            <span>
              <strong>Motivo da recusa:</strong> {doc.motivo}
            </span>
          </p>
        )}

        {/* A regra do atestado fica junto do atestado, não na lista geral. */}
        {doc.tipoSlug === "atestado-medico" && doc.status !== "aprovado" && (
          <p className="flex items-start gap-2 rounded-md bg-nevoa p-3 text-sm text-tinta-2">
            <Icone nome="alerta" tamanho={16} className="mt-0.5 shrink-0" />
            Com assinatura, carimbo e CRM do médico, emitido há menos de 6 meses.
          </p>
        )}

        {doc.inscricoes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold text-tinta-3">Usado em:</span>
            {doc.inscricoes.map((id) => (
              <span key={id} className="rounded-full bg-nevoa px-2 py-1 font-semibold text-tinta-2">
                {provas[id]}
              </span>
            ))}
          </div>
        )}
      </article>
    </li>
  );
}

export function PainelDocumentos({
  documentos,
  provas = {},
  dependenteId,
  limiteBytes,
}: {
  documentos: DocumentoParticipante[];
  provas?: Record<string, string>;
  dependenteId?: string;
  limiteBytes: number;
}) {
  const [aviso, setAviso] = useState<EstadoFormulario | null>(null);

  const contagem = ordem.map((s) => ({ status: s, total: documentos.filter((d) => d.status === s).length }));
  const atencao = documentos.filter((d) => d.exigido && (d.status === "recusado" || d.status === "pendente")).length;
  const ordenados = [...documentos].sort((a, b) => ordem.indexOf(a.status) - ordem.indexOf(b.status));

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-2">
        {contagem.map(({ status, total }) => {
          const s = statusDocumento[status];
          return (
            // Mesma altura e o mesmo alinhamento nas quatro: rótulo numa linha só, número embaixo.
            <div key={status} className={cx("flex min-w-0 flex-col justify-between gap-2 rounded-md px-4 py-3 ring-1 ring-inset", s.classe)}>
              <dt className="flex items-center gap-1.5 whitespace-nowrap text-xs font-bold">
                <Icone nome={s.icone} tamanho={15} traco={2.2} className="shrink-0" /> {s.rotulo}
              </dt>
              <dd className="text-3xl font-bold leading-none text-tinta">{total}</dd>
            </div>
          );
        })}
      </dl>

      <div aria-live="polite">
        {aviso?.erro ? (
          <p role="alert" className="flex items-start gap-3 rounded-md border border-pink-escuro bg-pink-claro p-4 text-sm font-semibold text-pink-profundo">
            <Icone nome="alerta" className="mt-0.5 shrink-0" />
            <span className="flex-1">{aviso.erro}</span>
            <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso" className="-m-2 flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/60">
              <Icone nome="fechar" tamanho={18} />
            </button>
          </p>
        ) : aviso?.ok ? (
          <p className="flex items-start gap-3 rounded-md border border-verde bg-verde-claro p-4 text-sm font-semibold text-verde-escuro">
            <Icone nome="check" className="mt-0.5 shrink-0" />
            <span className="flex-1">{aviso.mensagem}</span>
            <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso" className="-m-2 flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/60">
              <Icone nome="fechar" tamanho={18} />
            </button>
          </p>
        ) : atencao > 0 ? (
          <p className="flex items-start gap-3 rounded-md border border-pink-escuro bg-pink-claro p-4 text-sm font-semibold text-pink-profundo">
            <Icone nome="alerta" className="mt-0.5 shrink-0" />
            {atencao} {atencao === 1 ? "documento precisa" : "documentos precisam"} de envio para suas inscrições seguirem.
          </p>
        ) : null}
      </div>

      <ul className="flex flex-col gap-4">
        {ordenados.map((d) => (
          <LinhaDocumento key={d.id} doc={d} dependenteId={dependenteId} limiteBytes={limiteBytes} provas={provas} aoResponder={setAviso} />
        ))}
      </ul>
    </div>
  );
}
