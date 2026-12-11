"use client";

import type { InscricaoPainelItem, PresencaDiaApi } from "@festival-de-verao/shared-types";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { atualizarPresencaAdmin } from "@/app/admin/(painel)/acoes-festival";
import { Icone } from "@/components/ui/Icone";
import { categoriasDoCheckin, filtrarCheckin } from "@/lib/checkin";
import { botao, cx } from "@/lib/estilos";

interface Props {
  inscricoes: InscricaoPainelItem[];
  /** Vem do QR do comprovante (`?protocolo=`): abre a categoria da inscrição já filtrada. */
  protocoloInicial: string;
  /** Endereço da súmula para imprimir. */
  sumula: string;
}

const SELO: Record<PresencaDiaApi, { rotulo: string; classe: string }> = {
  PENDENTE: { rotulo: "Aguardando", classe: "bg-areia text-tinta-2" },
  PRESENTE: { rotulo: "Chegou", classe: "bg-turquesa-claro text-turquesa-profundo" },
  FALTOU: { rotulo: "Faltou", classe: "bg-pink-claro text-pink-profundo" },
};

/** Check-in do dia da prova: uma categoria por vez, busca e um toque para marcar presença. Pensado para o celular. */
export function CheckIn({ inscricoes, protocoloInicial, sumula }: Props) {
  const [lista, setLista] = useState(inscricoes);
  const doQr = protocoloInicial ? inscricoes.find((i) => i.protocolo.toUpperCase() === protocoloInicial.toUpperCase()) : undefined;
  const categorias = useMemo(() => categoriasDoCheckin(lista), [lista]);
  const [categoria, setCategoria] = useState(doQr?.categoriaId ?? categorias[0]?.id ?? "");
  const [busca, setBusca] = useState(doQr?.protocolo ?? "");
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(
    protocoloInicial && !doQr ? { tipo: "erro", texto: `Nenhuma inscrição confirmada com o protocolo ${protocoloInicial} neste evento.` } : null,
  );
  const [salvando, setSalvando] = useState<string | null>(null);
  const [, iniciar] = useTransition();

  const atual = categorias.find((c) => c.id === categoria);
  // Com busca, procura no evento todo (quem chega nem sempre sabe a categoria); sem busca, só a categoria escolhida.
  const visiveis = busca.trim() ? filtrarCheckin(lista, busca) : lista.filter((i) => i.categoriaId === categoria);

  function marcar(item: InscricaoPainelItem, presenca: PresencaDiaApi) {
    setSalvando(item.id);
    iniciar(async () => {
      const r = await atualizarPresencaAdmin(item.id, presenca);
      setSalvando(null);
      if (!r.ok) {
        setAviso({ tipo: "erro", texto: r.erro ?? "Não deu para salvar. Tente de novo." });
        return;
      }
      setLista((x) => x.map((y) => (y.id === item.id ? { ...y, presencaDia: presenca } : y)));
      const quem = item.equipe ?? item.integrantes.map((m) => m.nome).join(" e ");
      setAviso({ tipo: "ok", texto: presenca === "PENDENTE" ? `${quem}: marcação desfeita.` : `${quem}: ${SELO[presenca].rotulo.toLowerCase()}.` });
    });
  }

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex flex-col gap-3 cartao p-4 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="checkin-categoria" className="rotulo">
            Categoria
          </label>
          <select id="checkin-categoria" className="campo" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.modalidade} · {c.nome} ({c.presentes}/{c.total})
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="checkin-busca" className="rotulo">
            Buscar no evento
          </label>
          <input
            id="checkin-busca"
            type="search"
            className="campo"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome, equipe, protocolo ou CPF"
            autoComplete="off"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-tinta-2" aria-live="polite">
          {busca.trim()
            ? `${visiveis.length} ${visiveis.length === 1 ? "inscrição encontrada" : "inscrições encontradas"}`
            : atual && `${atual.presentes} de ${atual.total} ${atual.total === 1 ? "chegou" : "chegaram"}`}
        </p>
        <Link href={`${sumula}?categoria=${encodeURIComponent(categoria)}`} className={botao("secundario", "sm")} target="_blank">
          <Icone nome="imprimir" tamanho={18} /> Imprimir súmula
        </Link>
      </div>

      {aviso && (
        <p
          role={aviso.tipo === "erro" ? "alert" : "status"}
          className={cx(
            "flex items-center gap-2 rounded-xl border-2 p-3 text-sm font-semibold",
            aviso.tipo === "erro" ? "border-pink-escuro bg-pink-claro text-pink-profundo" : "border-turquesa bg-turquesa-claro text-turquesa-profundo",
          )}
        >
          <Icone nome={aviso.tipo === "erro" ? "alerta" : "check"} /> {aviso.texto}
        </p>
      )}

      {visiveis.length === 0 ? (
        <p className="cartao p-4 text-sm text-tinta-2">Ninguém encontrado. Confira o nome ou procure pelo CPF ou pelo protocolo.</p>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Inscrições para o check-in">
          {visiveis.map((i) => {
            const selo = SELO[i.presencaDia];
            const ocupado = salvando === i.id;
            return (
              <li key={i.id} className="flex flex-col gap-3 cartao p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="text-base font-bold">{i.equipe ?? i.integrantes.map((m) => m.nome).join(" e ")}</h2>
                    {i.equipe && <p className="text-sm text-tinta-2">{i.integrantes.map((m) => m.nome).join(", ")}</p>}
                    <p className="text-xs text-tinta-2">
                      {i.protocolo}
                      {busca.trim() && ` · ${i.modalidadeNome} · ${i.categoriaNome}`}
                    </p>
                  </div>
                  <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-bold", selo.classe)}>{selo.rotulo}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {i.presencaDia === "PENDENTE" ? (
                    <>
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => marcar(i, "PRESENTE")}
                        className={cx(botao("sucesso", "lg"), "flex-1")}
                        aria-label={`Chegou: ${i.protocolo}`}
                      >
                        <Icone nome="check" tamanho={20} /> Chegou
                      </button>
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => marcar(i, "FALTOU")}
                        className={cx(botao("fantasma", "lg"), "flex-1")}
                        aria-label={`Faltou: ${i.protocolo}`}
                      >
                        Faltou
                      </button>
                    </>
                  ) : (
                    <button type="button" disabled={ocupado} onClick={() => marcar(i, "PENDENTE")} className={botao("fantasma")} aria-label={`Desfazer: ${i.protocolo}`}>
                      Desfazer
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
