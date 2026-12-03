"use client";

import { useEffect, useMemo, useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { botao, cx, statusInscricao } from "@/lib/estilos";
import type { InscricaoAdmin, StatusInscricao } from "@/lib/tipos";

const POR_PAGINA = 10;

interface Props {
  inscricoes: InscricaoAdmin[];
  provas: Record<string, string>;
  modalidades: { slug: string; nome: string }[];
}

export function TabelaInscricoes({ inscricoes, provas, modalidades }: Props) {
  const [lista, setLista] = useState(inscricoes);
  const [busca, setBusca] = useState("");
  const [modalidade, setModalidade] = useState("todas");
  const [status, setStatus] = useState<StatusInscricao | "todos">("todos");
  const [pagina, setPagina] = useState(0);
  const [aberta, setAberta] = useState<InscricaoAdmin | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return lista.filter(
      (i) =>
        (modalidade === "todas" || i.modalidadeSlug === modalidade) &&
        (status === "todos" || i.status === status) &&
        (!q || i.atleta.toLowerCase().includes(q) || i.protocolo.toLowerCase().includes(q) || (i.equipe ?? "").toLowerCase().includes(q)),
    );
  }, [lista, busca, modalidade, status]);

  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const atual = Math.min(pagina, paginas - 1);
  const visiveis = filtradas.slice(atual * POR_PAGINA, atual * POR_PAGINA + POR_PAGINA);
  const temFiltro = busca || modalidade !== "todas" || status !== "todos";

  useEffect(() => {
    if (!aberta) return;
    const fechar = (e: KeyboardEvent) => e.key === "Escape" && setAberta(null);
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [aberta]);

  function mudarStatus(i: InscricaoAdmin, novo: StatusInscricao, mensagem: string) {
    setLista((x) => x.map((y) => (y.id === i.id ? { ...y, status: novo } : y)));
    setAberta(null);
    setAviso(`${i.protocolo} · ${mensagem}`);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-3xl border border-linha bg-white p-4 lg:flex-row lg:items-end">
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
              className="campo"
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
              className="campo"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as StatusInscricao | "todos");
                setPagina(0);
              }}
            >
              <option value="todos">Todas</option>
              {(Object.keys(statusInscricao) as StatusInscricao[]).map((s) => (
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
            className={botao("fantasma", "sm")}
            onClick={() => {
              setBusca("");
              setModalidade("todas");
              setStatus("todos");
              setPagina(0);
            }}
          >
            <Icone nome="fechar" tamanho={16} /> Limpar
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-tinta-2" aria-live="polite">
          <strong>{filtradas.length}</strong> {filtradas.length === 1 ? "inscrição" : "inscrições"}
          {temFiltro && " com esses filtros"}
        </p>
        <button type="button" className={botao("secundario", "sm")} onClick={() => setAviso(`Planilha com ${filtradas.length} inscrições gerada (fictícia).`)}>
          <Icone nome="baixar" tamanho={16} /> Exportar CSV
        </button>
      </div>

      {aviso && (
        <p role="status" className="flex items-center gap-3 rounded-2xl border-2 border-turquesa bg-turquesa-claro p-3 text-sm font-semibold text-turquesa-profundo">
          <Icone nome="check" /> <span className="flex-1">{aviso}</span>
          <button type="button" aria-label="Fechar aviso" onClick={() => setAviso(null)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/60">
            <Icone nome="fechar" tamanho={16} />
          </button>
        </p>
      )}

      {filtradas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-linha bg-white p-10 text-center">
          <Icone nome="busca" tamanho={32} className="text-tinta-3" />
          <p className="font-bold">Nenhuma inscrição encontrada</p>
          <p className="text-sm text-tinta-3">Tente outro nome ou limpe os filtros.</p>
        </div>
      ) : (
        <>
          {/* Tabela em telas largas */}
          <div className="hidden overflow-hidden rounded-3xl border border-linha bg-white xl:block">
            <table className="w-full text-sm">
              <thead className="bg-areia-2">
                <tr className="text-left text-tinta-3">
                  <th scope="col" className="px-4 py-3 font-semibold">Protocolo</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Atleta</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Prova</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Docs</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Situação</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((i) => (
                  <tr key={i.id} className="border-t border-linha hover:bg-areia-2">
                    <td className="px-4 py-3">
                      <span className="whitespace-nowrap font-semibold tabular-nums">{i.protocolo}</span>
                      <span className="block text-xs text-tinta-3">{i.criadaEm}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-2 font-semibold">
                        {i.atleta}
                        {i.idade < 18 && <span className="rounded-full bg-laranja-claro px-1.5 py-0.5 text-[0.7rem] font-bold text-laranja-profundo">Menor</span>}
                      </span>
                      <span className="block text-xs text-tinta-3">
                        {i.idade} anos · {i.cidade}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block">{provas[i.categoriaId]}</span>
                      {i.equipe && <span className="block text-xs text-tinta-3">{i.equipe}</span>}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <span className={cx("inline-flex items-center gap-1 font-semibold", i.documentos.ok === i.documentos.total ? "text-turquesa-escuro" : "text-tinta-2")}>
                        <Icone nome={i.documentos.ok === i.documentos.total ? "check" : "documento"} tamanho={15} />
                        {i.documentos.ok}/{i.documentos.total}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusSelo status={i.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => setAberta(i)} className={botao("fantasma", "sm")}>
                        Abrir <span className="sr-only">inscrição de {i.atleta}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cards no celular e no tablet */}
          <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
            {visiveis.map((i) => (
              <li key={i.id}>
                <button type="button" onClick={() => setAberta(i)} className="flex h-full w-full flex-col gap-2 rounded-3xl border border-linha bg-white p-4 text-left hover:border-borda">
                  <span className="flex items-start justify-between gap-2">
                    <span className="flex flex-col">
                      <span className="font-bold">{i.atleta}</span>
                      <span className="text-xs text-tinta-3">
                        {i.protocolo} · {i.idade} anos · {i.cidade}
                      </span>
                    </span>
                    <Icone nome="seta" tamanho={18} className="mt-1 shrink-0" />
                  </span>
                  <span className="text-sm text-tinta-2">
                    {provas[i.categoriaId]}
                    {i.equipe && ` · ${i.equipe}`}
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <StatusSelo status={i.status} />
                    <span className="text-xs font-semibold tabular-nums text-tinta-3">
                      Docs {i.documentos.ok}/{i.documentos.total}
                    </span>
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
          <button type="button" aria-label="Fechar" className="absolute inset-0 bg-tinta/50" onClick={() => setAberta(null)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col overflow-y-auto rounded-t-3xl bg-white sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[440px] sm:rounded-none sm:rounded-l-3xl">
            <div className="flex items-start justify-between gap-3 border-b border-linha p-5">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold tabular-nums text-tinta-3">{aberta.protocolo}</span>
                <h2 id="titulo-detalhe" className="titulo text-3xl leading-tight">
                  {aberta.atleta}
                </h2>
                <StatusSelo status={aberta.status} className="self-start" />
              </div>
              <button type="button" autoFocus onClick={() => setAberta(null)} aria-label="Fechar" className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-areia">
                <Icone nome="fechar" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-4 p-5 text-sm">
              <div className="col-span-2">
                <dt className="text-tinta-3">Prova</dt>
                <dd className="font-semibold">{provas[aberta.categoriaId]}</dd>
              </div>
              {aberta.equipe && (
                <div className="col-span-2">
                  <dt className="text-tinta-3">Equipe</dt>
                  <dd className="font-semibold">{aberta.equipe}</dd>
                </div>
              )}
              <div>
                <dt className="text-tinta-3">Idade</dt>
                <dd className="font-semibold">{aberta.idade} anos</dd>
              </div>
              <div>
                <dt className="text-tinta-3">Cidade</dt>
                <dd className="font-semibold">{aberta.cidade}</dd>
              </div>
              <div>
                <dt className="text-tinta-3">Inscrição feita em</dt>
                <dd className="font-semibold">{aberta.criadaEm}</dd>
              </div>
              <div>
                <dt className="text-tinta-3">Documentos</dt>
                <dd className="font-semibold">
                  {aberta.documentos.ok} de {aberta.documentos.total} aprovados
                </dd>
              </div>
            </dl>
            {aberta.idade < 18 && (
              <p className="mx-5 flex items-start gap-2 rounded-2xl bg-laranja-claro p-3 text-sm text-laranja-profundo">
                <Icone nome="escudo" tamanho={18} className="mt-0.5 shrink-0" />
                Menor de idade: a confirmação depende da autorização do responsável.
              </p>
            )}
            <div className="mt-auto flex flex-col gap-2 border-t border-linha p-5">
              <button type="button" onClick={() => mudarStatus(aberta, "confirmada", "inscrição confirmada.")} className={botao("sucesso")}>
                <Icone nome="check" tamanho={18} /> Confirmar inscrição
              </button>
              <button type="button" onClick={() => mudarStatus(aberta, "pendente_documentos", "pedido de correção enviado por e-mail.")} className={botao("secundario")}>
                <Icone nome="email" tamanho={18} /> Pedir correção de documentos
              </button>
              <button type="button" onClick={() => mudarStatus(aberta, "cancelada", "inscrição cancelada. A vaga foi para a lista de espera.")} className={botao("perigo")}>
                Cancelar inscrição
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
