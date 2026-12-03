import { cx } from "@/lib/estilos";

/*
 * Divisória entre seções em forma de ondas que deslizam devagar.
 * Cada camada é um SVG com o dobro da largura da tela e uma onda que se repete a cada 1440 unidades
 * (meia largura). A animação anda -50% e recomeça: como a onda se repete, a emenda não aparece.
 */
const ondas = [
  { d: "M0 40 Q 360 14 720 40 T 1440 40 T 2160 40 T 2880 40 V96 H0 Z", classe: "fill-turquesa opacity-20", duracao: "22s", reversa: false },
  { d: "M0 58 Q 360 84 720 58 T 1440 58 T 2160 58 T 2880 58 V96 H0 Z", classe: "fill-amarelo opacity-30", duracao: "16s", reversa: true },
];

export function DivisoriaOnda({ frente, className }: { frente: string; className?: string }) {
  return (
    <div className={cx("relative h-14 overflow-hidden md:h-24", className)} aria-hidden>
      {ondas.map((o) => (
        <svg
          key={o.d}
          viewBox="0 0 2880 96"
          preserveAspectRatio="none"
          className={cx("onda-desliza absolute inset-y-0 left-0 h-full w-[200%]", o.classe, o.reversa && "onda-desliza-reversa")}
          style={{ "--duracao": o.duracao } as React.CSSProperties}
        >
          <path d={o.d} />
        </svg>
      ))}
      {/* Camada da frente, na cor da seção de baixo. */}
      <svg
        viewBox="0 0 2880 96"
        preserveAspectRatio="none"
        className={cx("onda-desliza absolute inset-y-0 left-0 h-full w-[200%]", frente)}
        style={{ "--duracao": "30s" } as React.CSSProperties}
      >
        <path d="M0 66 Q 360 46 720 66 T 1440 66 T 2160 66 T 2880 66 V96 H0 Z" />
      </svg>
    </div>
  );
}
