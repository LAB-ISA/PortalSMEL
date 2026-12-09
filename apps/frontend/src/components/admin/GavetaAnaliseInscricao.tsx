"use client";

import type {
  DocumentoIntegrantePainel,
  InscricaoPainelItem,
  IntegrantePainelItem,
  PresencaDiaApi,
} from "@festival-de-verao/shared-types";
import { useState } from "react";
import { BotaoWhatsapp } from "@/components/admin/BotaoWhatsapp";
import { Icone } from "@/components/ui/Icone";
import { DocumentoSelo, StatusSelo } from "@/components/ui/Selos";
import { botao, cx } from "@/lib/estilos";
import { formatarPrazo } from "@/lib/inscricao";
import { mensagemDocumentos } from "@/lib/whatsapp";

const MOTIVOS_RECUSA = [
  "Arquivo ilegível ou desfocado",
  "Documento cortado ou sem o verso",
  "Nome não confere com o cadastro",
  "Fora da validade",
  "Falta assinatura",
];

const ROTULO_PRESENCA: Record<PresencaDiaApi, string> = {
  PENDENTE: "Não registrada",
  PRESENTE: "Presente",
  FALTOU: "Faltou",
};

function formatarDia(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [ano, mes, dia] = iso.split("-");
    return `${dia}/${mes}/${ano}`;
  }
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("pt-BR");
}

function calcularIdade(dataIso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataIso)) return null;
  const [ano, mes, dia] = dataIso.split("-").map(Number);
  const hoje = new Date();
  let idade = hoje.getFullYear() - ano;
  const mesAtual = hoje.getMonth() + 1;
  if (mesAtual < mes || (mesAtual === mes && hoje.getDate() < dia)) idade -= 1;
  return idade >= 0 ? idade : null;
}

function formatarCpf(cpf: string | null): string {
  if (!cpf) return "Não informado";
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

function papelIntegrante(m: IntegrantePainelItem): string {
  if (m.ehResponsavel) return "Responsável (compete)";
  if (m.dependente) return "Dependente";
  if (m.menor) return "Menor autorizado";
  return "Integrante";
}

function resumoIntegrante(m: IntegrantePainelItem): { texto: string; classe: string } {
  if (m.situacao === "AGUARDANDO_AUTORIZACAO") {
    return { texto: "Falta autorização", classe: "bg-laranja-claro text-laranja-profundo" };
  }
  const emAnalise = m.documentos.filter((d) => d.status === "em_analise").length;
  if (emAnalise > 0) {
    return { texto: `${emAnalise} para analisar`, classe: "bg-amarelo-claro text-laranja-profundo" };
  }
  if (m.documentos.some((d) => d.status === "recusado")) {
    return { texto: "Doc recusado", classe: "bg-pink-claro text-pink-profundo" };
  }
  if (m.documentos.some((d) => d.status === "pendente")) {
    return { texto: "Faltam docs", classe: "bg-areia text-tinta-2" };
  }
  return { texto: "Tudo aprovado", classe: "bg-turquesa-claro text-turquesa-profundo" };
}

interface Props {
  inscricao: InscricaoPainelItem;
  prova: string;
  salvando: boolean;
  onFechar: () => void;
  onPresenca: (presenca: PresencaDiaApi) => void;
  onCancelar: (motivo: string) => void;
  onAvaliarDocumento: (documentoId: string, status: "APROVADO" | "RECUSADO", motivoRecusa?: string) => Promise<boolean>;
}

export function GavetaAnaliseInscricao({
  inscricao,
  prova,
  salvando,
  onFechar,
  onPresenca,
  onCancelar,
  onAvaliarDocumento,
}: Props) {
  const primeiroComAnalise = inscricao.integrantes.find((m) => m.documentos.some((d) => d.status === "em_analise"));
  const [integranteId, setIntegranteId] = useState<string | null>(
    primeiroComAnalise?.id ?? inscricao.integrantes[0]?.id ?? null,
  );
  const [previaDocId, setPreviaDocId] = useState<string | null>(null);
  const [recusandoDocId, setRecusandoDocId] = useState<string | null>(null);
  const [motivoRecusa, setMotivoRecusa] = useState(MOTIVOS_RECUSA[0]);
  const [detalheRecusa, setDetalheRecusa] = useState("");
  const [cancelando, setCancelando] = useState(false);
  const [motivoCancelamento, setMotivoCancelamento] = useState("");

  const selecionado =
    inscricao.integrantes.find((m) => m.id === integranteId) ?? primeiroComAnalise ?? inscricao.integrantes[0] ?? null;
  const idadeSelecionado = selecionado ? calcularIdade(selecionado.dataNascimento) : null;
  const podeAvaliar = inscricao.status !== "cancelada";

  async function confirmarAvaliacao(doc: DocumentoIntegrantePainel, status: "APROVADO" | "RECUSADO") {
    if (!doc.documentoId) return;
    const motivoFinal = status === "RECUSADO" ? [motivoRecusa, detalheRecusa.trim()].filter(Boolean).join(" — ") : undefined;
    const ok = await onAvaliarDocumento(doc.documentoId, status, motivoFinal);
    if (ok) {
      setRecusandoDocId(null);
      setDetalheRecusa("");
    }
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="titulo-detalhe">
      <button type="button" aria-label="Fechar" className="absolute inset-0 bg-tinta/50" onClick={onFechar} />
      <div className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[min(96vw,960px)] sm:rounded-none sm:rounded-l-3xl">
        {/* Cabeçalho da inscrição */}
        <div className="flex items-start justify-between gap-3 border-b border-linha bg-white px-5 py-4">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold tabular-nums text-tinta-3">{inscricao.protocolo}</span>
              <StatusSelo status={inscricao.status} />
              <span className="text-xs text-tinta-3">· {formatarDia(inscricao.criadaEm)}</span>
            </div>
            <h2 id="titulo-detalhe" className="titulo truncate text-2xl leading-tight sm:text-3xl">
              {inscricao.equipe ? `${inscricao.equipe} · ${inscricao.atleta}` : inscricao.atleta}
            </h2>
            <p className="text-sm font-semibold text-tinta-2">{prova}</p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onFechar}
            aria-label="Fechar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-areia"
          >
            <Icone nome="fechar" />
          </button>
        </div>

        {/* Corpo em duas colunas: barra lateral de participantes + ficha/documentos do selecionado */}
        <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[270px_1fr] md:overflow-hidden">
          <aside className="flex flex-col gap-4 border-b border-linha bg-nevoa/55 p-4 md:overflow-y-auto md:border-b-0 md:border-r">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-tinta-3">
                  Participantes ({inscricao.integrantes.length})
                </h3>
                <span className="text-xs font-semibold tabular-nums text-tinta-2">
                  {inscricao.documentosOk}/{inscricao.documentosTotal} docs
                </span>
              </div>
              {!inscricao.representanteNaEquipe && (
                <p className="rounded-xl bg-white px-3 py-2 text-xs text-tinta-2 ring-1 ring-linha">
                  Responsável não compete (técnico ou responsável legal).
                </p>
              )}
              {inscricao.integrantes.length > 0 ? (
                <ul className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
                  {inscricao.integrantes.map((m) => {
                    const ativo = selecionado?.id === m.id;
                    const badge = resumoIntegrante(m);
                    return (
                      <li key={m.id} className="shrink-0 md:shrink">
                        <button
                          type="button"
                          onClick={() => {
                            setIntegranteId(m.id);
                            setPreviaDocId(null);
                            setRecusandoDocId(null);
                          }}
                          className={cx(
                            "flex w-56 flex-col gap-1 rounded-2xl border-2 p-3 text-left transition-colors md:w-full",
                            ativo
                              ? "border-azul bg-white shadow-xs"
                              : "border-transparent bg-white/75 hover:border-borda hover:bg-white",
                          )}
                        >
                          <span className="text-sm font-bold text-marinho">{m.nome}</span>
                          <span className="text-xs text-tinta-3">{papelIntegrante(m)}</span>
                          <span className={cx("mt-0.5 self-start rounded-full px-2 py-0.5 text-[11px] font-bold", badge.classe)}>
                            {badge.texto}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-2xl bg-white p-3 text-xs text-tinta-2 ring-1 ring-linha">
                  Nenhum atleta entrou na equipe ainda. Assim que aceitarem o link de convite, aparecerão aqui.
                </p>
              )}
            </div>

            {inscricao.motivoCancelamento && (
              <div className="rounded-2xl border border-pink-escuro/40 bg-pink-claro/40 p-3 text-xs">
                <strong className="block text-pink-profundo">Motivo do cancelamento</strong>
                <span className="text-pink-profundo">{inscricao.motivoCancelamento}</span>
              </div>
            )}

            {/* Ações da inscrição: presença e cancelamento */}
            {inscricao.status !== "cancelada" && (
              <div className="mt-auto flex flex-col gap-3 border-t border-linha pt-4">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-tinta-3">
                    Presença no dia · {ROTULO_PRESENCA[inscricao.presencaDia]}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={salvando}
                      onClick={() => onPresenca("PRESENTE")}
                      className={botao(inscricao.presencaDia === "PRESENTE" ? "sucesso" : "secundario", "sm")}
                    >
                      <Icone nome="check" tamanho={16} /> Presente
                    </button>
                    <button
                      type="button"
                      disabled={salvando}
                      onClick={() => onPresenca("FALTOU")}
                      className={botao(inscricao.presencaDia === "FALTOU" ? "perigo" : "secundario", "sm")}
                    >
                      Faltou
                    </button>
                  </div>
                </div>

                {!cancelando ? (
                  <button type="button" disabled={salvando} onClick={() => setCancelando(true)} className={botao("perigo", "sm")}>
                    Cancelar inscrição
                  </button>
                ) : (
                  <div className="flex flex-col gap-2 rounded-2xl border border-pink-escuro bg-pink-claro/40 p-3">
                    <label htmlFor="motivo-cancelamento" className="text-xs font-bold text-pink-profundo">
                      Motivo do cancelamento (mínimo 5 caracteres)
                    </label>
                    <textarea
                      id="motivo-cancelamento"
                      rows={2}
                      value={motivoCancelamento}
                      onChange={(e) => setMotivoCancelamento(e.target.value)}
                      className="campo text-xs"
                      placeholder="Ex.: Desistência solicitada pelo participante"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={salvando || motivoCancelamento.trim().length < 5}
                        onClick={() => {
                          onCancelar(motivoCancelamento);
                          setCancelando(false);
                          setMotivoCancelamento("");
                        }}
                        className={botao("perigo", "sm")}
                      >
                        {salvando ? "Cancelando…" : "Confirmar"}
                      </button>
                      <button type="button" onClick={() => setCancelando(false)} className={botao("fantasma", "sm")}>
                        Voltar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </aside>

          {/* Painel direito: ficha cadastral + documentos do participante */}
          <div className="flex flex-col gap-5 p-5 md:overflow-y-auto">
            {selecionado ? (
              <>
                <section className="flex flex-col gap-3 rounded-2xl border border-linha bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-linha pb-3">
                    <div>
                      <h3 className="text-lg font-bold text-marinho">{selecionado.nome}</h3>
                      <p className="text-xs text-tinta-3">{papelIntegrante(selecionado)}</p>
                    </div>
                    <span
                      className={cx(
                        "rounded-full px-2.5 py-1 text-xs font-bold",
                        selecionado.situacao === "CONFIRMADO"
                          ? "bg-turquesa-claro text-turquesa-profundo"
                          : "bg-laranja-claro text-laranja-profundo",
                      )}
                    >
                      {selecionado.situacao === "CONFIRMADO" ? "Confirmado na inscrição" : "Aguardando autorização"}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-xs text-tinta-3">CPF</dt>
                      <dd className="font-semibold tabular-nums">{formatarCpf(selecionado.cpf)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-tinta-3">Nascimento</dt>
                      <dd className="font-semibold tabular-nums">
                        {formatarDia(selecionado.dataNascimento)}
                        {idadeSelecionado !== null ? ` (${idadeSelecionado} anos)` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-tinta-3">Camiseta</dt>
                      <dd className="font-semibold">{selecionado.camiseta ?? "Não informada"}</dd>
                    </div>
                    {selecionado.email && (
                      <div className="col-span-2 sm:col-span-2">
                        <dt className="text-xs text-tinta-3">E-mail</dt>
                        <dd className="break-all font-semibold">{selecionado.email}</dd>
                      </div>
                    )}
                    {selecionado.telefone && (
                      <div>
                        <dt className="text-xs text-tinta-3">Telefone</dt>
                        <dd className="flex flex-wrap items-center gap-2 font-semibold">
                          {selecionado.telefone}
                          <BotaoWhatsapp
                            telefone={selecionado.telefone}
                            mensagem={mensagemDocumentos({
                              nome: selecionado.nome,
                              protocolo: inscricao.protocolo,
                              pendencias: selecionado.documentos
                                .filter((d) => d.status === "pendente" || d.status === "recusado")
                                .map((d) => ({ tipo: d.tipo, motivo: d.status === "recusado" ? d.motivo : undefined })),
                            })}
                            />
                        </dd>
                      </div>
                    )}
                    {selecionado.cidade && (
                      <div>
                        <dt className="text-xs text-tinta-3">Cidade</dt>
                        <dd className="font-semibold">{selecionado.cidade}</dd>
                      </div>
                    )}
                    {(inscricao.emergenciaNome || inscricao.emergenciaTelefone) && (
                      <div className="col-span-2 sm:col-span-2">
                        <dt className="text-xs text-tinta-3">Contato de emergência</dt>
                        <dd className="font-semibold">
                          {inscricao.emergenciaNome ?? "Não informado"}
                          {inscricao.emergenciaTelefone ? ` · ${inscricao.emergenciaTelefone}` : ""}
                        </dd>
                      </div>
                    )}
                    {!selecionado.ehResponsavel && (
                      <div className="col-span-2 sm:col-span-2">
                        <dt className="text-xs text-tinta-3">Representante da inscrição</dt>
                        <dd className="break-all font-semibold">
                          {inscricao.email}
                          {inscricao.telefone ? ` · ${inscricao.telefone}` : ""}
                        </dd>
                      </div>
                    )}
                    {inscricao.prazoEm && inscricao.status !== "cancelada" && (
                      <div>
                        <dt className="text-xs text-tinta-3">Prazo da inscrição</dt>
                        <dd className="font-semibold">{formatarPrazo(inscricao.prazoEm)}</dd>
                      </div>
                    )}
                    {inscricao.filaConfirmarAte && inscricao.status !== "cancelada" && (
                      <div>
                        <dt className="text-xs text-tinta-3">Vaga da fila — confirmar até</dt>
                        <dd className="font-semibold text-azul-escuro">{formatarPrazo(inscricao.filaConfirmarAte)}</dd>
                      </div>
                    )}
                  </dl>

                  {(selecionado.menor || selecionado.dependente || selecionado.responsavelNome) && (
                    <div className="mt-1 rounded-xl bg-laranja-claro/60 p-3 text-xs text-laranja-profundo">
                      <p className="font-bold">Responsável legal</p>
                      <p className="mt-0.5">
                        {selecionado.responsavelNome ?? "Não informado"}
                        {selecionado.responsavelParentesco ? ` · ${selecionado.responsavelParentesco}` : ""}
                        {selecionado.responsavelCpf ? ` · CPF ${formatarCpf(selecionado.responsavelCpf)}` : ""}
                      </p>
                      {selecionado.responsavelEmail && <p>{selecionado.responsavelEmail}</p>}
                      {selecionado.autorizadoEm && (
                        <p className="mt-0.5 font-semibold">Autorizado em {formatarDia(selecionado.autorizadoEm)}</p>
                      )}
                    </div>
                  )}
                </section>

                <section className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-marinho">Documentos do participante</h3>
                    <span className="text-xs text-tinta-3">
                      {selecionado.documentos.filter((d) => d.status === "aprovado").length} de {selecionado.documentos.length} aprovados
                    </span>
                  </div>

                  {selecionado.documentos.length === 0 ? (
                    <p className="rounded-2xl border border-linha bg-nevoa/50 p-4 text-sm text-tinta-2">
                      Esta modalidade não exige documentos para este participante.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-3">
                      {selecionado.documentos.map((doc) => {
                        const urlArquivo = doc.documentoId
                          ? `/admin/arquivos/documentos/${encodeURIComponent(doc.documentoId)}`
                          : null;
                        const mostrandoPrevia = Boolean(doc.documentoId && previaDocId === doc.documentoId);
                        const recusandoEste = Boolean(doc.documentoId && recusandoDocId === doc.documentoId);
                        const ehImagem = doc.mimeType?.startsWith("image/") ?? false;
                        const ehPdf = doc.mimeType === "application/pdf";

                        return (
                          <li key={doc.tipoSlug} className="flex flex-col gap-3 rounded-2xl border border-linha bg-white p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex flex-col gap-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-marinho">{doc.tipo}</span>
                                  <DocumentoSelo status={doc.status} />
                                </div>
                                <span className="text-xs text-tinta-3">
                                  {doc.reaproveitavel ? "Perfil (reaproveitável)" : "Específico desta inscrição"}
                                  {doc.nomeArquivo ? ` · ${doc.nomeArquivo}` : ""}
                                  {doc.enviadoEm ? ` · Enviado em ${formatarDia(doc.enviadoEm)}` : ""}
                                </span>
                              </div>

                              {urlArquivo && (
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setPreviaDocId(mostrandoPrevia ? null : (doc.documentoId ?? null))}
                                    className={botao("secundario", "sm")}
                                  >
                                    <Icone nome="olho" tamanho={16} /> {mostrandoPrevia ? "Ocultar" : "Ver arquivo"}
                                  </button>
                                  <a href={urlArquivo} target="_blank" rel="noopener noreferrer" className={botao("fantasma", "sm")}>
                                    <Icone nome="baixar" tamanho={16} /> Abrir
                                  </a>
                                </div>
                              )}
                            </div>

                            {doc.status === "pendente" && (
                              <p className="text-xs text-tinta-3">Aguardando envio pelo participante.</p>
                            )}

                            {doc.motivo && (
                              <p className="rounded-xl bg-pink-claro p-2.5 text-xs font-semibold text-pink-profundo">
                                Motivo da recusa: {doc.motivo}
                              </p>
                            )}

                            {mostrandoPrevia && urlArquivo && (
                              <div className="overflow-hidden rounded-xl border border-linha bg-nevoa">
                                {ehImagem ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={urlArquivo}
                                    alt={`${doc.tipo} de ${selecionado.nome}`}
                                    className="mx-auto max-h-[380px] w-auto object-contain"
                                  />
                                ) : ehPdf ? (
                                  <object
                                    data={urlArquivo}
                                    type="application/pdf"
                                    aria-label={`${doc.tipo} de ${selecionado.nome}`}
                                    className="block h-[420px] w-full bg-white"
                                  >
                                    <p className="p-6 text-center text-sm text-tinta-2">
                                      Não foi possível exibir o PDF aqui.{" "}
                                      <a href={urlArquivo} target="_blank" rel="noopener noreferrer" className="font-bold text-azul underline">
                                        Abrir em outra aba
                                      </a>
                                    </p>
                                  </object>
                                ) : (
                                  <p className="p-6 text-center text-sm text-tinta-2">
                                    Prévia indisponível para este tipo de arquivo.{" "}
                                    <a href={urlArquivo} target="_blank" rel="noopener noreferrer" className="font-bold text-azul underline">
                                      Abrir em outra aba
                                    </a>
                                  </p>
                                )}
                              </div>
                            )}

                            {podeAvaliar && doc.documentoId && (
                              !recusandoEste ? (
                                <div className="flex flex-wrap gap-2 border-t border-linha pt-3">
                                  <button
                                    type="button"
                                    disabled={salvando || doc.status === "aprovado"}
                                    onClick={() => confirmarAvaliacao(doc, "APROVADO")}
                                    className={botao("sucesso", "sm")}
                                  >
                                    <Icone nome="check" tamanho={16} /> {doc.status === "aprovado" ? "Aprovado" : "Aprovar"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={salvando}
                                    onClick={() => {
                                      setRecusandoDocId(doc.documentoId ?? null);
                                      setMotivoRecusa(MOTIVOS_RECUSA[0]);
                                      setDetalheRecusa("");
                                    }}
                                    className={botao("perigo", "sm")}
                                  >
                                    Recusar com motivo
                                  </button>
                                </div>
                              ) : (
                                <div className="flex flex-col gap-2.5 rounded-2xl border border-pink-escuro bg-pink-claro/40 p-3">
                                  <div className="flex flex-col gap-1">
                                    <label htmlFor={`motivo-${doc.tipoSlug}`} className="text-xs font-bold text-pink-profundo">
                                      Motivo principal
                                    </label>
                                    <select
                                      id={`motivo-${doc.tipoSlug}`}
                                      value={motivoRecusa}
                                      onChange={(e) => setMotivoRecusa(e.target.value)}
                                      className="campo text-sm"
                                    >
                                      {MOTIVOS_RECUSA.map((m) => (
                                        <option key={m}>{m}</option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <label htmlFor={`detalhe-${doc.tipoSlug}`} className="text-xs font-bold text-pink-profundo">
                                      Observação adicional (opcional)
                                    </label>
                                    <input
                                      id={`detalhe-${doc.tipoSlug}`}
                                      value={detalheRecusa}
                                      onChange={(e) => setDetalheRecusa(e.target.value)}
                                      className="campo text-sm"
                                      placeholder="Ex.: Reenvie frente e verso em boa iluminação"
                                    />
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    <button
                                      type="button"
                                      disabled={salvando}
                                      onClick={() => confirmarAvaliacao(doc, "RECUSADO")}
                                      className={botao("perigo", "sm")}
                                    >
                                      {salvando ? "Salvando…" : "Confirmar recusa"}
                                    </button>
                                    <button type="button" onClick={() => setRecusandoDocId(null)} className={botao("fantasma", "sm")}>
                                      Cancelar
                                    </button>
                                  </div>
                                </div>
                              )
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-linha p-8 text-center text-sm text-tinta-3">
                Nenhum participante para exibir nesta inscrição ainda.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
