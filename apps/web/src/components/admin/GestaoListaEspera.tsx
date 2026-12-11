"use client";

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

export function GestaoListaEspera({
  pessoas,
  grupos,
  convocadas = [],
}: {
  pessoas: ItemListaEsperaPainel[];
  grupos: Grupo[];
  convocadas?: ItemConvocadoFilaPainel[];
}) {
  const [lista, setLista] = useState(pessoas);
  const [categoria, setCategoria] = useState(grupos[0]?.categoriaId);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();

  const grupo = grupos.find((g) => g.categoriaId === categoria);
  const fila = lista.filter((p) => p.categoriaId === categoria).sort((a, b) => a.posicao - b.posicao);
  const proximo = fila[0];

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

      <div className="flex flex-col gap-3 cartao p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm">
          <p className="font-bold text-marinho">Promoção automática ativa ao cancelar inscrições</p>
          <p className="text-tinta-3">
            Se uma vaga estiver disponível (ex.: após aumentar o limite da categoria), você também pode chamar o próximo manualmente.
          </p>
        </div>
        <button
          type="button"
          disabled={!proximo || salvando}
          onClick={() => proximo && convocar(proximo)}
          className={botao("principal", "sm")}
        >
          <Icone nome="email" tamanho={16} /> {salvando ? "Convocando…" : "Chamar o próximo"}
        </button>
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
          <p className="text-sm text-tinta-2">Ninguém restante na fila desta categoria.</p>
        ) : (
          <ol className="flex flex-col divide-y divide-linha">
            {fila.map((p, idx) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-azul-claro font-bold text-azul-escuro tabular-nums">
                    {idx + 1}º
                  </span>
                  <div>
                    <p className="font-bold text-marinho">
                      {p.equipe ? `${p.equipe} · ${p.atleta}` : p.atleta}
                    </p>
                    <p className="text-xs text-tinta-3">
                      {p.protocolo} · {p.email} · entrou em {p.entrouEm}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" disabled={salvando} onClick={() => convocar(p)} className={botao("secundario", "sm")}>
                    Convocar
                  </button>
                  <button type="button" disabled={salvando} onClick={() => remover(p)} className={botao("fantasma", "sm")}>
                    Remover
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
