"use client";

import type { InscricaoPainelItem, PresencaDiaApi, StatusInscricao } from "@festival-de-verao/shared-types";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { atualizarPresencaAdmin, avaliarDocumentoAdmin, cancelarInscricaoAdmin } from "@/app/admin/(painel)/acoes-festival";
import { GavetaAnaliseInscricao } from "@/components/admin/GavetaAnaliseInscricao";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { botao, cx, statusInscricao } from "@/lib/estilos";

const POR_PAGINA = 10;

type FiltroRapido = "todas" | "analise" | "pendencias" | "confirmadas" | "fila" | "canceladas";

const ROTULO_PRESENCA: Record<PresencaDiaApi, string> = {
  PENDENTE: "Não registrada",
  PRESENTE: "Presente",
  FALTOU: "Faltou",
};

const ABAS_FILTRO: { id: FiltroRapido; rotulo: string }[] = [
  { id: "analise", rotulo: "Para analisar" },
  { id: "todas", rotulo: "Todas" },
  { id: "pendencias", rotulo: "Com pendências" },
  { id: "confirmadas", rotulo: "Confirmadas" },
  { id: "fila", rotulo: "Lista de espera" },
  { id: "canceladas", rotulo: "Canceladas" },
];

function formatarDia(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("pt-BR");
}

function combinaAba(i: InscricaoPainelItem, aba: FiltroRapido): boolean {
  if (aba === "todas") return true;
  if (aba === "analise") return i.status === "em_analise" || i.documentosEmAnalise > 0;
  if (aba === "pendencias") {
    return i.status === "pendente_documentos" || i.status === "aguardando_equipe" || i.status === "aguardando_autorizacao";
  }
  if (aba === "confirmadas") return i.status === "confirmada";
  if (aba === "fila") return i.status === "lista_espera";
  return i.status === "cancelada";
}

interface Props {
  inscricoes: InscricaoPainelItem[];
  provas: Record<string, string>;
  modalidades: { slug: string; nome: string }[];
  filtroInicial?: FiltroRapido;
  statusInicial?: StatusInscricao | "todos";
  inscricaoInicialId?: string | null;
}

export function TabelaInscricoes({
  inscricoes,
  provas,
  modalidades,
  filtroInicial = "todas",
  statusInicial = "todos",
  inscricaoInicialId = null,
}: Props) {
  const router = useRouter();
  const [lista, setLista] = useState(inscricoes);
  const [inscricoesAnteriores, setInscricoesAnteriores] = useState(inscricoes);
  if (inscricoes !== inscricoesAnteriores) {
    setInscricoesAnteriores(inscricoes);
    setLista(inscricoes);
  }
  const [aba, setAba] = useState<FiltroRapido>(statusInicial !== "todos" ? "todas" : filtroInicial);
  const [busca, setBusca] = useState("");
  const [modalidade, setModalidade] = useState("todas");
  const [status, setStatus] = useState<StatusInscricao | "todos">(statusInicial);
  const [pagina, setPagina] = useState(0);
  const [abertaId, setAbertaId] = useState<string | null>(() =>
    inscricaoInicialId && inscricoes.some((i) => i.id === inscricaoInicialId) ? inscricaoInicialId : null,
  );
  const [queryAnterior, setQueryAnterior] = useState({
    filtroInicial,
    statusInicial,
    inscricaoInicialId,
  });
  if (
    queryAnterior.filtroInicial !== filtroInicial ||
    queryAnterior.statusInicial !== statusInicial ||
    queryAnterior.inscricaoInicialId !== inscricaoInicialId
  ) {
    setQueryAnterior({ filtroInicial, statusInicial, inscricaoInicialId });
    setAba(statusInicial !== "todos" ? "todas" : filtroInicial);
    setStatus(statusInicial);
    setPagina(0);
    setAbertaId(inscricaoInicialId && inscricoes.some((i) => i.id === inscricaoInicialId) ? inscricaoInicialId : null);
  }
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();

  const aberta = useMemo(() => lista.find((i) => i.id === abertaId) ?? null, [lista, abertaId]);

  const contadoresAba = useMemo(
    () =>
      Object.fromEntries(ABAS_FILTRO.map((a) => [a.id, lista.filter((i) => combinaAba(i, a.id)).length])) as Record<
        FiltroRapido,
        number
      >,
    [lista],
  );

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return lista.filter(
      (i) =>
        combinaAba(i, aba) &&
        (modalidade === "todas" || i.modalidadeSlug === modalidade) &&
        (status === "todos" || i.status === status) &&
        (!q ||
          i.atleta.toLowerCase().includes(q) ||
          i.protocolo.toLowerCase().includes(q) ||
          (i.equipe ?? "").toLowerCase().includes(q) ||
          i.integrantes.some((m) => m.nome.toLowerCase().includes(q))),
    );
  }, [lista, aba, busca, modalidade, status]);

  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const atual = Math.min(pagina, paginas - 1);
  const visiveis = filtradas.slice(atual * POR_PAGINA, atual * POR_PAGINA + POR_PAGINA);
  const temFiltro = busca || modalidade !== "todas" || status !== "todos" || aba !== "todas";

  useEffect(() => {
    if (!abertaId) return;
    const fechar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbertaId(null);
    };
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [abertaId]);

  function registrarPresenca(item: InscricaoPainelItem, presenca: PresencaDiaApi) {
    setAviso(null);
    iniciar(async () => {
      const res = await atualizarPresencaAdmin(item.id, presenca);
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: res.erro ?? "Erro ao registrar presença." });
        return;
      }
      setLista((x) => x.map((y) => (y.id === item.id ? { ...y, presencaDia: presenca } : y)));
      setAviso({ tipo: "ok", texto: `${item.protocolo} · Presença marcada como ${ROTULO_PRESENCA[presenca].toLowerCase()}.` });
      router.refresh();
    });
  }

  function confirmarCancelamento(item: InscricaoPainelItem, motivo: string) {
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
      setAbertaId(null);
      setAviso({ tipo: "ok", texto: `${item.protocolo} · ${res.mensagem ?? "Inscrição cancelada."}` });
      router.refresh();
    });
  }

  async function avaliarDocumento(
    documentoId: string,
    novoStatus: "APROVADO" | "RECUSADO",
    motivoRecusa?: string,
  ): Promise<boolean> {
    setAviso(null);
    const res = await avaliarDocumentoAdmin(documentoId, novoStatus, motivoRecusa);
    if (!res.ok) {
      setAviso({ tipo: "erro", texto: res.erro ?? "Não foi possível salvar a avaliação do documento." });
      return false;
    }
    const statusDoc: "aprovado" | "recusado" = novoStatus === "APROVADO" ? "aprovado" : "recusado";
    setLista((atualLista) =>
      atualLista.map((item) => {
        let alterou = false;
        const integrantesAtualizados = item.integrantes.map((m) => ({
          ...m,
          documentos: m.documentos.map((d) => {
            if (d.documentoId !== documentoId) return d;
            alterou = true;
            return {
              ...d,
              status: statusDoc,
              motivo: novoStatus === "RECUSADO" ? motivoRecusa : undefined,
            };
          }),
        }));
        if (!alterou) return item;
        const todosDocs = integrantesAtualizados.flatMap((m) => m.documentos);
        return {
          ...item,
          integrantes: integrantesAtualizados,
          documentosOk: todosDocs.filter((d) => d.status === "aprovado").length,
          documentosEmAnalise: todosDocs.filter((d) => d.status === "em_analise").length,
        };
      }),
    );
    setAviso({
      tipo: "ok",
      texto: res.mensagem ?? (novoStatus === "APROVADO" ? "Documento aprovado." : "Documento recusado."),
    });
    router.refresh();
    return true;
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Filtros rápidos de inscrições" className="flex gap-2 overflow-x-auto pb-1">
        {ABAS_FILTRO.map((a) => {
          const ativa = aba === a.id;
          const n = contadoresAba[a.id];
          return (
            <button
              key={a.id}
              role="tab"
              type="button"
              aria-selected={ativa}
              onClick={() => {
                setAba(a.id);
                setStatus("todos");
                setPagina(0);
              }}
              className={cx(
                "flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold whitespace-nowrap transition-colors",
                ativa ? "bg-marinho text-white" : "bg-white text-tinta-2 ring-1 ring-linha hover:bg-nevoa",
              )}
            >
              {a.rotulo}
              <span
                className={cx(
                  "rounded-full px-2 py-0.5 text-xs tabular-nums",
                  ativa
                    ? "bg-white/20 text-white"
                    : a.id === "analise" && n > 0
                      ? "bg-amarelo text-tinta"
                      : "bg-nevoa text-tinta-3",
                )}
              >
                {n}
              </span>
            </button>
          );
        })}
      </div>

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
              placeholder="Nome do atleta, protocolo ou equipe"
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
                const proximo = e.target.value as StatusInscricao | "todos";
                setStatus(proximo);
                if (proximo !== "todos") setAba("todas");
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
              setAba("todas");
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
                  <th scope="col" className="px-4 py-3 font-semibold">Documentos</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Presença</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Data</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((i) => (
                  <tr
                    key={i.id}
                    onClick={() => setAbertaId(i.id)}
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
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums">
                      {i.documentosEmAnalise > 0 ? (
                        <span className="rounded-full bg-amarelo-claro px-2.5 py-1 text-laranja-profundo">
                          {i.documentosEmAnalise} para analisar
                        </span>
                      ) : (
                        <span className="text-tinta-3">
                          {i.documentosOk}/{i.documentosTotal} aprovados
                        </span>
                      )}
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
                  onClick={() => setAbertaId(i.id)}
                  className="cartao flex w-full flex-col gap-2 p-4 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tabular-nums text-tinta-3">{i.protocolo}</span>
                    <StatusSelo status={i.status} />
                  </div>
                  <span className="font-bold text-marinho">{i.atleta}</span>
                  <span className="text-sm text-tinta-2">{provas[i.categoriaId] ?? `${i.modalidadeNome} · ${i.categoriaNome}`}</span>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {i.documentosEmAnalise > 0 ? (
                      <span className="rounded-full bg-amarelo-claro px-2 py-0.5 font-bold text-laranja-profundo">
                        {i.documentosEmAnalise} para analisar
                      </span>
                    ) : (
                      <span className="text-tinta-3">
                        {i.documentosOk}/{i.documentosTotal} docs aprovados
                      </span>
                    )}
                    <span className="text-tinta-3">
                      · Presença: {ROTULO_PRESENCA[i.presencaDia]} · {formatarDia(i.criadaEm)}
                    </span>
                  </div>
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
        <GavetaAnaliseInscricao
          inscricao={aberta}
          prova={provas[aberta.categoriaId] ?? `${aberta.modalidadeNome} · ${aberta.categoriaNome}`}
          salvando={salvando}
          onFechar={() => setAbertaId(null)}
          onPresenca={(p) => registrarPresenca(aberta, p)}
          onCancelar={(motivo) => confirmarCancelamento(aberta, motivo)}
          onAvaliarDocumento={avaliarDocumento}
        />
      )}
    </div>
  );
}
