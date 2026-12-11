"use client";

import { useEffect, useRef } from "react";

/**
 * Topo da página inicial com parallax discreto. Lê a rolagem só enquanto o topo está na tela
 * e passa as distâncias por variáveis CSS (--y-logo, --y-halo, --y-ondas e a rolagem bruta em --y), usadas no globals.css.
 */
export function ParallaxInicio({
  children,
  className,
  rotulo,
  ...resto
}: {
  children: React.ReactNode;
  className?: string;
  /** id do título da seção (aria-labelledby). */
  rotulo?: string;
} & Omit<React.ComponentPropsWithoutRef<"section">, "children" | "className">) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const menosMovimento = window.matchMedia("(prefers-reduced-motion: reduce)");
    let quadro = 0;
    let visivel = true;

    const aplicar = () => {
      quadro = 0;
      const y = menosMovimento.matches ? 0 : Math.max(0, window.scrollY);
      el.style.setProperty("--y", String(Math.round(y)));
      el.style.setProperty("--y-logo", `${Math.round(y * 0.12)}px`);
      el.style.setProperty("--y-halo", `${Math.round(y * 0.14)}px`);
      // As ondas descem no máximo 4% da largura da tela (cerca de 56 px no computador), para nunca sumirem atrás da faixa.
      el.style.setProperty("--y-ondas", `${Math.round(Math.min(window.innerWidth * 0.04, y * 0.14))}px`);
    };
    const rolar = () => {
      if (visivel && !quadro) quadro = requestAnimationFrame(aplicar);
    };
    const observador = new IntersectionObserver(([entrada]) => {
      visivel = entrada.isIntersecting;
      rolar();
    });

    observador.observe(el);
    window.addEventListener("scroll", rolar, { passive: true });
    menosMovimento.addEventListener("change", rolar);
    aplicar();
    return () => {
      observador.disconnect();
      window.removeEventListener("scroll", rolar);
      menosMovimento.removeEventListener("change", rolar);
      if (quadro) cancelAnimationFrame(quadro);
    };
  }, []);

  return (
    <section ref={ref} className={className} aria-labelledby={rotulo} {...resto}>
      {children}
    </section>
  );
}
