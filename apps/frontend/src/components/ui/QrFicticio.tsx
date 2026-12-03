/** QR code de mentira, só para o visual. Gera um padrão fixo a partir do texto. */
function gerarModulos(texto: string, n: number) {
  let semente = 0;
  for (const ch of texto) semente = (semente * 31 + ch.charCodeAt(0)) >>> 0;
  const emFinder = (x: number, y: number) => (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
  const modulos: { x: number; y: number }[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      semente = (semente * 1664525 + 1013904223) >>> 0;
      if (!emFinder(x, y) && semente / 2 ** 32 > 0.52) modulos.push({ x, y });
    }
  }
  return modulos;
}

export function QrFicticio({ texto, tamanho = 168 }: { texto: string; tamanho?: number }) {
  const n = 25;
  const modulos = gerarModulos(texto, n);

  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={7} height={7} fill="#231f20" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="#231f20" />
    </g>
  );

  return (
    <svg
      viewBox={`-1 -1 ${n + 2} ${n + 2}`}
      width={tamanho}
      height={tamanho}
      role="img"
      aria-label={`QR code de check-in ${texto} (fictício)`}
      shapeRendering="crispEdges"
      className="rounded-xl bg-white"
    >
      <rect x={-1} y={-1} width={n + 2} height={n + 2} fill="#fff" />
      {modulos.map((m) => (
        <rect key={`${m.x}-${m.y}`} x={m.x} y={m.y} width={1} height={1} fill="#231f20" />
      ))}
      {finder(0, 0)}
      {finder(n - 7, 0)}
      {finder(0, n - 7)}
    </svg>
  );
}
