"use client";

import { ROTULO_ALTERACAO_PLACAR, ROTULO_ESTADO_PARTIDA, textoDoPlacar, type AlteracaoPlacar, type PartidaChave } from "@festival-de-verao/shared-types";

const dataHora = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );

/**
 * Histórico do placar de uma partida: quem lançou, marcou o parcial, finalizou, corrigiu ou apagou, quando, e o valor
 * de antes e o novo. Carrega só quando alguém abre (um pedido para a categoria inteira) e mostra as linhas desta partida.
 */
export function HistoricoPartida({
  p,
  historico,
  carregar,
}: {
  p: PartidaChave;
  historico: { itens: AlteracaoPlacar[] | null; erro?: string; carregando: boolean };
  carregar: () => void;
}) {
  if (p.situacao === "folga") return null;
  const linhas = historico.itens?.filter((h) => h.partidaId === p.id) ?? [];
  return (
    <details className="mt-1 text-sm" onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && carregar()}>
      <summary className="cursor-pointer text-xs font-semibold text-azul-escuro hover:underline">Ver histórico</summary>
      <div className="mt-2 border-t border-marinho/10 pt-2" aria-live="polite">
        {historico.carregando && <p className="text-xs text-tinta-3">Carregando…</p>}
        {historico.erro && <p className="text-xs font-semibold text-pink-profundo">{historico.erro}</p>}
        {historico.itens && linhas.length === 0 && <p className="text-xs text-tinta-3">Nenhuma alteração de placar nesta partida.</p>}
        {linhas.length > 0 && (
          <ol className="flex flex-col gap-1.5">
            {linhas.map((h) => (
              <li key={h.id} className="flex flex-col text-xs">
                <span className="font-semibold text-marinho">
                  {ROTULO_ALTERACAO_PLACAR[h.tipo]}
                  {h.tipo !== "importado" && <span className="font-normal text-tinta-2"> · {h.adminNome} · {dataHora(h.em)}</span>}
                </span>
                <span className="text-tinta-2">
                  {h.tipo === "importado" ? `${textoDoPlacar(h.depois)} (lançado antes do histórico, hora desconhecida)` : `${textoDoPlacar(h.antes)} → ${textoDoPlacar(h.depois)}`}
                </span>
                {h.estadoAntes && h.estadoDepois && h.estadoAntes !== h.estadoDepois && (
                  <span className="text-tinta-3">
                    {ROTULO_ESTADO_PARTIDA[h.estadoAntes]} → {ROTULO_ESTADO_PARTIDA[h.estadoDepois]}
                  </span>
                )}
                {h.motivo && <span className="text-tinta-3">Motivo: {h.motivo}</span>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </details>
  );
}
