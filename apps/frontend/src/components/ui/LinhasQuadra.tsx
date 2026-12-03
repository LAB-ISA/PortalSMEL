import { cx } from "@/lib/estilos";

/**
 * Linhas de quadra (meio de campo, área e círculo central) usadas como textura sobre o marinho.
 * Com `desenhar`, as linhas se desenham uma vez na entrada (respeita "reduzir movimento").
 */
export function LinhasQuadra({ className, desenhar = false }: { className?: string; desenhar?: boolean }) {
  return (
    <svg viewBox="0 0 600 600" fill="none" aria-hidden className={cx("pointer-events-none", desenhar && "linhas-desenha", className)}>
      <rect x="60" y="120" width="480" height="360" rx="8" stroke="currentColor" strokeWidth="2" pathLength={1} />
      <line x1="300" y1="120" x2="300" y2="480" stroke="currentColor" strokeWidth="2" pathLength={1} />
      <circle cx="300" cy="300" r="60" stroke="currentColor" strokeWidth="2" pathLength={1} />
      <path d="M60 220h70v160H60M540 220h-70v160h70" stroke="currentColor" strokeWidth="2" pathLength={1} />
      <circle cx="300" cy="300" r="250" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 10" />
      <circle cx="300" cy="300" r="290" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 10" />
    </svg>
  );
}
