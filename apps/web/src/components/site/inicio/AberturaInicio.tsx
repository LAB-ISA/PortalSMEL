"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const pedeMenosMovimento = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// Carregando a página do zero: roda enquanto o navegador lê o HTML, antes da primeira pintura, e liga a abertura
// (nunca para quem pede menos movimento). Sem JavaScript, nada aparece.
const ligarAbertura = `(function(){try{var e=document.getElementById("abertura");if(!e)return;if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;e.setAttribute("data-ativa","")}catch(_){}})()`;

/**
 * Abertura curta da página do Festival: fundo roxo, a onda original sobe e a logo do Festival aparece. Toca a cada entrada.
 * As páginas de modalidade usam a mesma abertura com outra cor de fundo (`cor`, qualquer cor CSS), a cor do texto
 * (`classeTexto`) e outro conteúdo no centro (`children`, no lugar da logo).
 */
export function AberturaInicio({
  cor,
  classeTexto = "text-white",
  children,
}: {
  cor?: string;
  classeTexto?: string;
  children?: React.ReactNode;
} = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const [fechada, setFechada] = useState(false);

  // Entrando por um link do portal (navegação sem recarregar), o script acima não roda: liga aqui, antes da pintura.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !el.hasAttribute("data-ativa") && !pedeMenosMovimento()) el.setAttribute("data-ativa", "");
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || !el.hasAttribute("data-ativa")) return;

    const desligar = () => el.removeAttribute("data-ativa");
    const fim = window.setTimeout(desligar, 2300);
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFechada(true);
    };
    document.addEventListener("keydown", tecla);
    return () => {
      window.clearTimeout(fim);
      document.removeEventListener("keydown", tecla);
    };
  }, []);

  useEffect(() => {
    if (!fechada) return;
    const el = ref.current;
    const t = window.setTimeout(() => el?.removeAttribute("data-ativa"), 260);
    return () => window.clearTimeout(t);
  }, [fechada]);

  return (
    <>
      <div
        id="abertura"
        ref={ref}
        className={`abertura ${classeTexto}`}
        style={cor ? { background: cor } : undefined}
        data-fechada={fechada ? "" : undefined}
        suppressHydrationWarning
      >
        <div className="abertura-onda" aria-hidden>
          <Image src="/marca/ondas.png" alt="" width={1600} height={554} sizes="110vw" className="abertura-onda-img block h-auto w-full" />
        </div>
        <div className="absolute inset-0 flex items-center justify-center pb-[14vw]" aria-hidden>
          {children ?? <Image src="/marca/logo-festival.png" alt="" width={900} height={740} className="abertura-logo h-auto w-[min(340px,58vw)]" />}
        </div>
        <button
          type="button"
          onClick={() => setFechada(true)}
          className="absolute inset-0 flex cursor-pointer items-start justify-end p-4 sm:p-6"
          aria-label="Pular abertura"
        >
          <span className="inline-flex h-11 items-center rounded-full border border-current px-5 text-sm font-semibold">Pular</span>
        </button>
      </div>
      <script
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: ligarAbertura }}
      />
    </>
  );
}
