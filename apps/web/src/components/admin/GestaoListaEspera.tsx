"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { cancelarInscricaoAdmin, promoverListaEsperaAdmin } from "@/app/admin/(painel)/acoes-festival";
import { BotaoWhatsapp } from "@/components/admin/BotaoWhatsapp";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { formatarPrazo } from "@/lib/inscricao";
import { mensagemConvocacao } from "@/lib/whatsapp";

export interface ItemListaEsperaPainel {
  id: string;
  protocolo: string;
  posicao: number;
  atleta: string;
  email: string;
  equipe?: string;
  categoriaId: string;
  entrouEm: string;
  todosSaquarema?: boolean;
  comprovanteStatus?: "aprovado" | "em_analise" | "pendente" | null;
}

export interface ItemConvocadoFilaPainel {
  id: string;
  protocolo: string;
  atleta: string;
  email: string;
  telefone?: string | null;
  equipe?: string;
  prova: string;
  filaConfirmarAte: string;
}

interface Grupo {
  categoriaId: string;
  prova: string;
  vagas: number;
  inscritos: number;
}

const ROTULO_COMPROVANTE = {
  aprovado: { texto: "Comprovante aprovado", classe: "bg-turquesa-claro text-turquesa-profundo" },
  em_analise: { texto: "Comprovante em análise", classe: "bg-amarelo-claro text-laranja-profundo" },
  pendente: { texto: "Comprovante pendente", classe: "bg-areia text-tinta-2" },
} as const;

export function GestaoListaEspera({
  pessoas,
  grupos,
  convocadas = [],
  eventoSlug,
}: {
  pessoas: ItemListaEsperaPainel[];
  grupos: Grupo[];
  convocadas?: ItemConvocadoFilaPainel[];
  eventoSlug?: string;
}) {
  const [lista, setLista] = useState(pessoas);
  const [categoria, setCategoria] = useState(grupos[0]?.categoriaId);
  const [soSaquarema, setSoSaquarema] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();

  const grupo = grupos.find((g) => g.categoriaId === categoria);
  const filaCategoria = lista.filter((p) => p.categoriaId === categoria).sort((a, b) => a.posicao - b.posicao);
  const fila = soSaquarema ? filaCategoria.filter((p) => p.todosSaquarema) : filaCategoria;
  const proximo = filaCategoria[0];
  const vagasLivres = grupo ? Math.max(0, grupo.vagas - grupo.inscritos) : 0;
  const travadaParaConferencia =
    vagasLivres > 0 && filaCategoria.some((p) => p.todosSaquarema && p.comprovanteStatus === "em_analise");

  function convocar(p: ItemListaEsperaPainel) {
    setAviso(null);
    iniciar(async () => {
      const res = await promoverListaEsperaAdmin(p.id);
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: res.erro ?? "Não foi possível convocar da fila." });
        return;
      }
      setLista((curr) => curr.filter((x) => x.id !== p.id));
      setAviso({ tipo: "ok", texto: res.mensagem ?? `Inscrição ${p.protocolo} convocada.` });
    });
  }

  function remover(p: ItemListaEsperaPainel) {
    setAviso(null);
    iniciar(async () => {
      const res = await cancelarInscricaoAdmin(p.id, "Removida da lista de espera pela organização.");
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: res.erro ?? "Não foi possível remover da fila." });
        return;
      }
      setLista((curr) => curr.filter((x) => x.id !== p.id));
      setAviso({ tipo: "ok", texto: `${p.protocolo} removida da fila.` });
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {convocadas.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-azul bg-azul-claro/30 p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-marinho">Convocadas aguardando confirmação (48 h)</h2>
            <span className="text-xs font-semibold text-azul-escuro">{convocadas.length} em aberto</span>
          </div>
          <ul className="flex flex-col gap-2">
            {convocadas.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 text-sm">
                <div>
                  <p className="font-bold text-marinho">
                    {c.equipe ? `${c.equipe} · ${c.atleta}` : c.atleta}
                  </p>
                  <p className="text-xs text-tinta-3">
                    {c.protocolo} · {c.prova} · {c.email}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-amarelo-claro px-3 py-1 text-xs font-bold text-tinta">
                    Confirmar até {formatarPrazo(c.filaConfirmarAte)}
                  </span>
                  <BotaoWhatsapp
                    telefone={c.telefone}
                    rotulo="Avisar no WhatsApp"
                    mensagem={mensagemConvocacao({ nome: c.atleta, prova: c.prova, ate: formatarPrazo(c.filaConfirmarAte) })}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {grupos.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {grupos.map((g) => {
            const n = lista.filter((p) => p.categoriaId === g.categoriaId).length;
            const sel = g.categoriaId === categoria;
            return (
              <button
                key={g.categoriaId}
                type="button"
                aria-pressed={sel}
                onClick={() => {
                  setCategoria(g.categoriaId);
                  setAviso(null);
                }}
                className={cx(
                  "flex flex-col gap-1 rounded-2xl border-2 p-4 text-left",
                  sel ? "border-azul bg-azul-claro/40" : "border-linha bg-white hover:border-borda",
                )}
              >
                <span className="text-sm font-bold leading-tight">{g.prova}</span>
                <span className="titulo text-3xl text-roxo">{n}</span>
                <span className="text-xs text-tinta-3">
                  na fila · {g.inscritos}/{g.vagas} vagas
                </span>
              </button>
            );
          })}
        </div>
      )}

      {travadaParaConferencia && (
        <p role="status" className="flex items-start gap-2 rounded-2xl border border-amarelo bg-amarelo-claro p-4 text-sm font-semibold text-marinho">
          <Icone nome="alerta" tamanho={18} className="mt-0.5 shrink-0 text-laranja-profundo" />
          <span>
            {vagasLivres === 1 ? "Há 1 vaga livre aguardando" : `Há ${vagasLivres} vagas livres aguardando`} conferência do comprovante de residência de morador de Saquarema na fila. Ao aprovar, a convocação sobe automaticamente.
          </span>
        </p>
      )}

      <div className="flex flex-col gap-3 cartao p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm">
          <p className="font-bold text-marinho">Prioridade de Saquarema com conferência de comprovante</p>
          <p className="text-tinta-3">
            Se houver vaga disponível, você também pode conferir os documentos e convocar manualmente.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={soSaquarema}
            onClick={() => setSoSaquarema((v) => !v)}
            className={botao(soSaquarema ? "principal" : "secundario", "sm")}
          >
            {soSaquarema ? "Mostrando: Todos de Saquarema" : "Filtrar: Todos de Saquarema"}
          </button>
          <button
            type="button"
            disabled={!proximo || salvando}
            onClick={() => proximo && convocar(proximo)}
            className={botao("principal", "sm")}
          >
            <Icone nome="email" tamanho={16} /> {salvando ? "Convocando…" : "Chamar o próximo"}
          </button>
        </div>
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

      <section className="cartao flex flex-col gap-3 p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-marinho">{grupo?.prova ?? "Fila"}</h2>
          <span className="text-xs font-semibold text-tinta-3">{fila.length} na fila</span>
        </div>
        {fila.length === 0 ? (
          <p className="text-sm text-tinta-2">
            {soSaquarema
              ? "Nenhuma inscrição na fila onde todos os participantes são de Saquarema."
              : "Ninguém restante na fila desta categoria."}
          </p>
        ) : (
          <ol className="flex flex-col divide-y divide-linha">
            {fila.map((p, idx) => {
              const comp = p.comprovanteStatus ? ROTULO_COMPROVANTE[p.comprovanteStatus] : null;
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-azul-claro font-bold text-azul-escuro tabular-nums">
                      {idx + 1}º
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-marinho">
                          {p.equipe ? `${p.equipe} · ${p.atleta}` : p.atleta}
                        </p>
                        {p.todosSaquarema && (
                          <span className="rounded-full bg-turquesa-claro px-2 py-0.5 text-[11px] font-bold text-turquesa-profundo">
                            Todos de Saquarema
                          </span>
                        )}
                        {comp && (
                          <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-bold", comp.classe)}>
                            {comp.texto}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-tinta-3">
                        {p.protocolo} · {p.email} · entrou em {p.entrouEm}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {eventoSlug && (
                      <Link
                        href={`/admin/eventos/${encodeURIComponent(eventoSlug)}/inscricoes?inscricao=${encodeURIComponent(p.id)}`}
                        className={botao("fantasma", "sm")}
                      >
                        Conferir docs
                      </Link>
                    )}
                    <button type="button" disabled={salvando} onClick={() => convocar(p)} className={botao("secundario", "sm")}>
                      Convocar
                    </button>
                    <button type="button" disabled={salvando} onClick={() => remover(p)} className={botao("fantasma", "sm")}>
                      Remover
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
