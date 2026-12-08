"use client";

import type { InscricaoPainelItem, PresencaDiaApi, StatusInscricao } from "@festival-de-verao/shared-types";
import { useEffect, useMemo, useState, useTransition } from "react";
import { atualizarPresencaAdmin, cancelarInscricaoAdmin } from "@/app/admin/(painel)/acoes-festival";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { botao, cx, statusInscricao } from "@/lib/estilos";
import { formatarPrazo } from "@/lib/inscricao";

const POR_PAGINA = 10;

const ROTULO_PRESENCA: Record<PresencaDiaApi, string> = {
  PENDENTE: "Não registrada",
  PRESENTE: "Presente",
  FALTOU: "Faltou",
};

function formatarDia(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("pt-BR");
}

interface Props {
  inscricoes: InscricaoPainelItem[];
  provas: Record<string, string>;
  modalidades: { slug: string; nome: string }[];
}

export function TabelaInscricoes({ inscricoes, provas, modalidades }: Props) {
  const [lista, setLista] = useState(inscricoes);
  const [busca, setBusca] = useState("");
  const [modalidade, setModalidade] = useState("todas");
  const [status, setStatus] = useState<StatusInscricao | "todos">("todos");
  const [pagina, setPagina] = useState(0);
  const [aberta, setAberta] = useState<InscricaoPainelItem | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return lista.filter(
      (i) =>
        (modalidade === "todas" || i.modalidadeSlug === modalidade) &&
        (status === "todos" || i.status === status) &&
        (!q ||
          i.atleta.toLowerCase().includes(q) ||
          i.protocolo.toLowerCase().includes(q) ||
          (i.equipe ?? "").toLowerCase().includes(q)),
    );
  }, [lista, busca, modalidade, status]);

  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const atual = Math.min(pagina, paginas - 1);
  const visiveis = filtradas.slice(atual * POR_PAGINA, atual * POR_PAGINA + POR_PAGINA);
  const temFiltro = busca || modalidade !== "todas" || status !== "todos";

  useEffect(() => {
    if (!aberta) return;
    const fechar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberta(null);
        setCancelando(false);
        setMotivo("");
      }
    };
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [aberta]);

  function registrarPresenca(item: InscricaoPainelItem, presenca: PresencaDiaApi) {
    setAviso(null);
    iniciar(async () => {
      const res = await atualizarPresencaAdmin(item.id, presenca);
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: res.erro ?? "Erro ao registrar presença." });
        return;
      }
      setLista((x) => x.map((y) => (y.id === item.id ? { ...y, presencaDia: presenca } : y)));
      setAberta((curr) => (curr && curr.id === item.id ? { ...curr, presencaDia: presenca } : curr));
      setAviso({ tipo: "ok", texto: `${item.protocolo} · Presença marcada como ${ROTULO_PRESENCA[presenca].toLowerCase()}.` });
    });
  }

  function confirmarCancelamento(item: InscricaoPainelItem) {
    setAviso(null);
    iniciar(async () => {
      const res = await cancelarInscricaoAdmin(item.id, motivo);
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: res.erro ?? "Erro ao cancelar inscrição." });
        return;
      }
      setLista((x) =>
        x.map((y) => (y.id === item.id ? { ...y, status: "cancelada", motivoCancelamento: motivo.trim() } : y)),
      );
      setAberta(null);
      setCancelando(false);
      setMotivo("");
      setAviso({ tipo: "ok", texto: `${item.protocolo} · ${res.mensagem ?? "Inscrição cancelada."}` });
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 cartao p-4 lg:flex-row lg:items-end">
        <div className="flex flex-1 flex-col gap-1">
          <label htmlFor="busca" className="text-xs font-semibold text-tinta-3">
            Buscar
          </label>
          <div className="relative">
            <Icone nome="busca" tamanho={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-tinta-3" />
            <input
              id="busca"
              type="search"
              className="campo w-full pl-11"
              placeholder="Nome, protocolo ou equipe"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setPagina(0);
              }}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:flex">
          <div className="flex flex-col gap-1">
            <label htmlFor="f-mod" className="text-xs font-semibold text-tinta-3">
              Modalidade
            </label>
            <select
              id="f-mod"
              className="campo text-sm"
              value={modalidade}
              onChange={(e) => {
                setModalidade(e.target.value);
                setPagina(0);
              }}
            >
              <option value="todas">Todas</option>
              {modalidades.map((m) => (
                <option key={m.slug} value={m.slug}>
                  {m.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="f-status" className="text-xs font-semibold text-tinta-3">
              Situação
            </label>
            <select
              id="f-status"
              className="campo text-sm"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as StatusInscricao | "todos");
                setPagina(0);
              }}
            >
              <option value="todos">Todas</option>
              {(
                [
                  "confirmada",
                  "em_analise",
                  "pendente_documentos",
                  "aguardando_equipe",
                  "aguardando_autorizacao",
                  "lista_espera",
                  "cancelada",
                ] as const
              ).map((s) => (
                <option key={s} value={s}>
                  {statusInscricao[s].rotulo}
                </option>
              ))}
            </select>
          </div>
        </div>
        {temFiltro && (
          <button
            type="button"
            onClick={() => {
              setBusca("");
              setModalidade("todas");
              setStatus("todos");
              setPagina(0);
            }}
            className={botao("fantasma", "sm")}
          >
            Limpar filtros
          </button>
        )}
      </div>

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

      {filtradas.length === 0 ? (
        <div className="cartao p-8 text-center text-sm text-tinta-2">Nenhuma inscrição encontrada para esses filtros.</div>
      ) : (
        <>
          <div className="hidden overflow-x-auto cartao md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-linha text-left text-tinta-3">
                  <th scope="col" className="px-4 py-3 font-semibold">Protocolo</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Atleta</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Prova</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Situação</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Presença</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Data</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((i) => (
                  <tr
                    key={i.id}
                    onClick={() => {
                      setAberta(i);
                      setCancelando(false);
                      setMotivo("");
                    }}
                    className="cursor-pointer border-b border-linha last:border-0 hover:bg-nevoa"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">{i.protocolo}</td>
                    <td className="px-4 py-3">
                      <span className="font-semibold">{i.atleta}</span>
                      {i.equipe && <span className="block text-xs text-tinta-3">{i.equipe}</span>}
                    </td>
                    <td className="px-4 py-3 text-tinta-2">{provas[i.categoriaId] ?? `${i.modalidadeNome} · ${i.categoriaNome}`}</td>
                    <td className="px-4 py-3">
                      <StatusSelo status={i.status} />
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-tinta-2">{ROTULO_PRESENCA[i.presencaDia]}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-tinta-3">{formatarDia(i.criadaEm)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="flex flex-col gap-3 md:hidden">
            {visiveis.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => {
                    setAberta(i);
                    setCancelando(false);
                    setMotivo("");
                  }}
                  className="cartao flex w-full flex-col gap-2 p-4 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tabular-nums text-tinta-3">{i.protocolo}</span>
                    <StatusSelo status={i.status} />
                  </div>
                  <span className="font-bold text-marinho">{i.atleta}</span>
                  <span className="text-sm text-tinta-2">{provas[i.categoriaId] ?? `${i.modalidadeNome} · ${i.categoriaNome}`}</span>
                  <span className="text-xs text-tinta-3">
                    Presença: {ROTULO_PRESENCA[i.presencaDia]} · {formatarDia(i.criadaEm)}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <nav aria-label="Páginas" className="flex items-center justify-between gap-2">
            <button type="button" disabled={atual === 0} onClick={() => setPagina(atual - 1)} className={botao("secundario", "sm")}>
              <Icone nome="seta" tamanho={16} className="rotate-180" /> Anterior
            </button>
            <span className="text-sm text-tinta-3">
              Página {atual + 1} de {paginas}
            </span>
            <button type="button" disabled={atual >= paginas - 1} onClick={() => setPagina(atual + 1)} className={botao("secundario", "sm")}>
              Próxima <Icone nome="seta" tamanho={16} />
            </button>
          </nav>
        </>
      )}

      {aberta && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="titulo-detalhe">
          <button
            type="button"
            aria-label="Fechar"
            className="absolute inset-0 bg-tinta/50"
            onClick={() => {
              setAberta(null);
              setCancelando(false);
            }}
          />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col overflow-y-auto rounded-t-3xl bg-white sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[440px] sm:rounded-none sm:rounded-l-3xl">
            <div className="flex items-start justify-between gap-3 border-b border-linha p-5">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold tabular-nums text-tinta-3">{aberta.protocolo}</span>
                <h2 id="titulo-detalhe" className="titulo text-3xl leading-tight">
                  {aberta.atleta}
                </h2>
                <StatusSelo status={aberta.status} className="self-start" />
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setAberta(null);
                  setCancelando(false);
                }}
                aria-label="Fechar"
                className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-areia"
              >
                <Icone nome="fechar" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-4 p-5 text-sm">
              <div className="col-span-2">
                <dt className="text-tinta-3">Prova</dt>
                <dd className="font-semibold">{provas[aberta.categoriaId] ?? `${aberta.modalidadeNome} · ${aberta.categoriaNome}`}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-tinta-3">E-mail do representante</dt>
                <dd className="break-all font-semibold">{aberta.email}</dd>
              </div>
              {aberta.equipe && (
                <div className="col-span-2">
                  <dt className="text-tinta-3">Equipe</dt>
                  <dd className="font-semibold">{aberta.equipe}</dd>
                </div>
              )}
              <div>
                <dt className="text-tinta-3">Inscrição feita em</dt>
                <dd className="font-semibold">{formatarDia(aberta.criadaEm)}</dd>
              </div>
              <div>
                <dt className="text-tinta-3">Documentos</dt>
                <dd className="font-semibold">
                  {aberta.documentosOk} de {aberta.documentosTotal} aprovados
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-tinta-3">Presença no dia</dt>
                <dd className="font-semibold">{ROTULO_PRESENCA[aberta.presencaDia]}</dd>
              </div>
              {aberta.filaConfirmarAte && aberta.status !== "cancelada" && (
                <div className="col-span-2">
                  <dt className="text-tinta-3">Vaga da fila — confirmar até</dt>
                  <dd className="font-semibold text-azul-escuro">{formatarPrazo(aberta.filaConfirmarAte)}</dd>
                </div>
              )}
              {aberta.prazoEm && aberta.status !== "cancelada" && (
                <div className="col-span-2">
                  <dt className="text-tinta-3">Prazo para completar</dt>
                  <dd className="font-semibold">{formatarPrazo(aberta.prazoEm)}</dd>
                </div>
              )}
              {aberta.integrantes.length > 0 && (
                <div className="col-span-2">
                  <dt className="text-tinta-3">
                    Atletas ({aberta.integrantes.length})
                    {!aberta.representanteNaEquipe && " · responsável não compete"}
                  </dt>
                  <dd className="mt-1.5">
                    <ul className="flex flex-col gap-1.5">
                      {aberta.integrantes.map((m) => (
                        <li key={m.id} className="flex items-center justify-between gap-2 rounded-xl bg-nevoa px-3 py-2 text-xs">
                          <span className="font-semibold text-marinho">
                            {m.nome}
                            {m.ehResponsavel ? " (responsável)" : m.dependente ? " (dependente)" : m.menor ? " (menor)" : ""}
                          </span>
                          <span
                            className={cx(
                              "shrink-0 rounded-full px-2 py-0.5 font-semibold",
                              m.situacao === "CONFIRMADO"
                                ? "bg-turquesa-claro text-turquesa-profundo"
                                : "bg-laranja-claro text-laranja-profundo",
                            )}
                          >
                            {m.situacao === "CONFIRMADO" ? "Confirmado" : "Falta autorização"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
              {aberta.motivoCancelamento && (
                <div className="col-span-2">
                  <dt className="text-tinta-3">Motivo do cancelamento</dt>
                  <dd className="font-semibold text-pink-profundo">{aberta.motivoCancelamento}</dd>
                </div>
              )}
            </dl>
            {aberta.temMenor && (
              <p className="mx-5 mb-4 flex items-start gap-2 rounded-2xl bg-laranja-claro p-3 text-sm text-laranja-profundo">
                <Icone nome="escudo" tamanho={18} className="mt-0.5 shrink-0" />
                Inscrição com menor de idade: exige documentação de responsável.
              </p>
            )}
            {aberta.status !== "cancelada" && (
              <div className="mt-auto flex flex-col gap-3 border-t border-linha p-5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={salvando}
                    onClick={() => registrarPresenca(aberta, "PRESENTE")}
                    className={botao("sucesso", "sm")}
                  >
                    <Icone nome="check" tamanho={16} /> Presente
                  </button>
                  <button
                    type="button"
                    disabled={salvando}
                    onClick={() => registrarPresenca(aberta, "FALTOU")}
                    className={botao("secundario", "sm")}
                  >
                    Faltou
                  </button>
                </div>

                {!cancelando ? (
                  <button type="button" disabled={salvando} onClick={() => setCancelando(true)} className={botao("perigo")}>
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
                      value={motivo}
                      onChange={(e) => setMotivo(e.target.value)}
                      className="campo text-sm"
                      placeholder="Ex.: Desistência solicitada pelo participante"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={salvando || motivo.trim().length < 5}
                        onClick={() => confirmarCancelamento(aberta)}
                        className={botao("perigo", "sm")}
                      >
                        {salvando ? "Cancelando…" : "Confirmar cancelamento"}
                      </button>
                      <button type="button" onClick={() => setCancelando(false)} className={botao("fantasma", "sm")}>
                        Voltar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
