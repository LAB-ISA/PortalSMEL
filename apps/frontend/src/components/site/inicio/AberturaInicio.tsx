"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const CHAVE = "festival-abertura-vista";

// Roda enquanto o navegador lê o HTML, antes da primeira pintura: liga a abertura só na
// primeira entrada da sessão e nunca para quem pede menos movimento. Sem JavaScript, nada aparece.
const ligarAbertura = `(function(){try{var e=document.getElementById("abertura");if(!e||sessionStorage.getItem("${CHAVE}"))return;sessionStorage.setItem("${CHAVE}","1");if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;e.setAttribute("data-ativa","")}catch(_){}})()`;

/** Abertura curta da página inicial: fundo roxo, a onda original sobe e a logo do Festival aparece. */
export function AberturaInicio() {
  const ref = useRef<HTMLDivElement>(null);
  const [fechada, setFechada] = useState(false);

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
      <div id="abertura" ref={ref} className="abertura" data-fechada={fechada ? "" : undefined} suppressHydrationWarning>
        <div className="abertura-onda" aria-hidden>
          <Image src="/marca/ondas.png" alt="" width={1600} height={554} sizes="110vw" className="abertura-onda-img block h-auto w-full" />
        </div>
        <div className="absolute inset-0 flex items-center justify-center pb-[14vw]" aria-hidden>
          <Image src="/marca/logo-festival.png" alt="" width={900} height={740} className="abertura-logo h-auto w-[min(340px,58vw)]" />
        </div>
        <button
          type="button"
          onClick={() => setFechada(true)}
          className="absolute inset-0 flex cursor-pointer items-start justify-end p-4 sm:p-6"
          aria-label="Pular abertura"
        >
          <span className="inline-flex h-11 items-center rounded-full border border-white/50 px-5 text-sm font-semibold text-white">Pular</span>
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
