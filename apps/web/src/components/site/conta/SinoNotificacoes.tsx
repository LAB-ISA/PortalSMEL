"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { marcarNotificacoesLidas } from "@/app/(site)/minha-conta/acoes-notificacoes";
import { ItemNotificacao } from "@/components/site/conta/ItemNotificacao";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { NotificacaoNaTela } from "@/lib/notificacoes";

const FOCAVEIS = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Sino do cabeçalho: o número de não lidas e um painel com as últimas notificações, "Marcar todas como lidas" e
 * "Ver todas". O foco fica preso no painel enquanto ele está aberto; Esc ou clique fora fecham e devolvem o foco.
 */
export function SinoNotificacoes({ itens, naoLidas }: { itens: NotificacaoNaTela[]; naoLidas: number }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const ultimas = itens.slice(0, 6);

  useEffect(() => {
    if (!aberto) return;
    painel.current?.querySelector<HTMLElement>(FOCAVEIS)?.focus();
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        botaoRef.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !painel.current) return;
      const lista = [...painel.current.querySelectorAll<HTMLElement>(FOCAVEIS)];
      if (lista.length === 0) return;
      const [primeiro, ultimo] = [lista[0], lista[lista.length - 1]];
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro.focus();
      }
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  const numero = naoLidas > 9 ? "9+" : String(naoLidas);

  return (
    <div ref={caixa} className="relative">
      <button
        ref={botaoRef}
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-controls="painel-notificacoes"
        aria-label={naoLidas > 0 ? `Notificações, ${naoLidas} ${naoLidas === 1 ? "nova" : "novas"}` : "Notificações"}
        className={cx(
          "relative flex h-11 w-11 items-center justify-center rounded-md transition-colors duration-200",
          "text-tinta-2 hover:bg-azul-claro hover:text-marinho group-data-[sobre-foto=true]/cab:text-white group-data-[sobre-foto=true]/cab:hover:bg-white/15",
          aberto && "bg-azul-claro text-marinho group-data-[sobre-foto=true]/cab:bg-white/15",
        )}
      >
        <Icone nome="sino" tamanho={21} traco={2.1} />
        {naoLidas > 0 && (
          <span
            aria-hidden
            className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-pink-escuro px-1 font-placar text-[11px] font-bold leading-none text-white ring-2 ring-white"
          >
            {numero}
          </span>
        )}
      </button>

      {aberto && (
        <div
          ref={painel}
          id="painel-notificacoes"
          role="dialog"
          aria-modal="false"
          aria-labelledby="titulo-painel-notificacoes"
          className="menu-desce fixed inset-x-3 top-[4.5rem] z-50 flex max-h-[min(34rem,calc(100dvh-6rem))] flex-col overflow-hidden rounded-xl border border-linha bg-white text-tinta shadow-[0_18px_40px_rgba(15,47,87,0.18)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[24rem]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-linha px-4 py-3">
            <h2 id="titulo-painel-notificacoes" className="text-lg font-bold text-marinho">
              Notificações
            </h2>
            {naoLidas > 0 && (
              <form action={marcarNotificacoesLidas}>
                <button type="submit" className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-xs font-bold text-azul hover:bg-azul-claro">
                  <Icone nome="check" tamanho={14} /> Marcar todas como lidas
                </button>
              </form>
            )}
          </div>

          {ultimas.length === 0 ? (
            <p className="flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-tinta-3">
              <Icone nome="sino" tamanho={28} className="text-linha" />
              Nada por aqui ainda. Avisamos quando sua inscrição andar ou chegar o dia da prova.
            </p>
          ) : (
            <ul className="flex flex-col gap-1 overflow-y-auto overscroll-contain p-1.5">
              {ultimas.map((n) => (
                <li key={n.chave}>
                  <ItemNotificacao n={n} compacto aoEscolher={() => setAberto(false)} />
                </li>
              ))}
            </ul>
          )}

          <Link
            href="/minha-conta/notificacoes"
            onClick={() => setAberto(false)}
            className="flex min-h-12 items-center justify-center gap-1.5 border-t border-linha text-sm font-bold text-azul hover:bg-nevoa"
          >
            Ver todas as notificações <Icone nome="seta" tamanho={15} />
          </Link>
        </div>
      )}
    </div>
  );
}
