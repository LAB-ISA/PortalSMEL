"use client";

// Gráficos do painel em SVG/HTML puro, sem biblioteca.
// Regras: barras de até 24px com ponta arredondada de 4px (base reta), linha de 2px,
// grade fina, rótulos seletivos, tooltip no hover e no teclado, e visão em tabela.

import { useEffect, useRef, useState } from "react";
import { coresGrafico, cx } from "@/lib/estilos";

const COR = coresGrafico;
const GRADE = "var(--color-grade)";
const TEXTO_EIXO = "var(--color-tinta-3)";

const numero = (v: number) => v.toLocaleString("pt-BR");

function useLargura<T extends HTMLElement>(inicial = 560) {
  const ref = useRef<T>(null);
  const [largura, setLargura] = useState(inicial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setLargura(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, largura] as const;
}

function escala(max: number, partes = 4) {
  const bruto = Math.max(1, max) / partes;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  const n = bruto / mag;
  const passo = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  const topo = Math.ceil(max / passo) * passo;
  const ticks: number[] = [];
  for (let v = 0; v <= topo + 1e-9; v += passo) ticks.push(Math.round(v));
  return { topo, ticks };
}

function colunaPath(x: number, y: number, w: number, h: number, r = 4) {
  r = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

// ---------- moldura comum: título, legenda e alternância gráfico/tabela ----------

export interface Tabela {
  colunas: string[];
  linhas: (string | number)[][];
}

export function CartaoGrafico({
  titulo,
  descricao,
  legenda,
  tabela,
  children,
  className,
}: {
  titulo: string;
  descricao?: string;
  legenda?: { nome: string; cor: string }[];
  tabela: Tabela;
  children: React.ReactNode;
  className?: string;
}) {
  const [verTabela, setVerTabela] = useState(false);
  return (
    <figure className={cx("flex min-w-0 flex-col gap-4 rounded-3xl border border-linha bg-white p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <figcaption className="flex flex-col gap-0.5">
          <span className="text-lg font-bold">{titulo}</span>
          {descricao && <span className="text-sm text-tinta-3">{descricao}</span>}
        </figcaption>
        <button
          type="button"
          onClick={() => setVerTabela((v) => !v)}
          aria-pressed={verTabela}
          className="min-h-10 shrink-0 rounded-full px-3 text-sm font-semibold text-tinta-2 ring-1 ring-borda hover:bg-areia"
        >
          {verTabela ? "Ver gráfico" : "Ver tabela"}
        </button>
      </div>
      {legenda && !verTabela && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-tinta-2">
          {legenda.map((l) => (
            <li key={l.nome} className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-[3px]" style={{ background: l.cor }} />
              {l.nome}
            </li>
          ))}
        </ul>
      )}
      {verTabela ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-linha text-left text-tinta-3">
                {tabela.colunas.map((c, k) => (
                  <th key={c} scope="col" className={cx("py-2 font-semibold", k > 0 && "text-right")}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tabela.linhas.map((l, i) => (
                <tr key={i} className="border-b border-linha last:border-0">
                  {l.map((v, k) => (
                    <td key={k} className={cx("py-2", k > 0 && "text-right tabular-nums")}>
                      {typeof v === "number" ? numero(v) : v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </figure>
  );
}

function Dica({ x, y, largura, valor, rotulo, cor }: { x: number; y: number; largura: number; valor: string; rotulo: string; cor: string }) {
  const esquerda = Math.min(Math.max(x, 70), largura - 70);
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 flex -translate-x-1/2 -translate-y-full flex-col rounded-xl bg-tinta px-3 py-2 text-white shadow-lg"
      style={{ left: esquerda, top: y - 10 }}
    >
      <span className="text-base font-bold tabular-nums">{valor}</span>
      <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-white/80">
        <span className="h-0.5 w-3 rounded-full" style={{ background: cor }} />
        {rotulo}
      </span>
    </div>
  );
}

// ---------- linha com área (uma série, mudança no tempo) ----------

export function GraficoLinha({ dados, serie, altura = 240 }: { dados: { rotulo: string; valor: number }[]; serie: string; altura?: number }) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const [ativo, setAtivo] = useState<number | null>(null);
  const m = { t: 16, r: 40, b: 28, l: 36 };
  const w = largura - m.l - m.r;
  const h = altura - m.t - m.b;
  const { topo, ticks } = escala(Math.max(...dados.map((d) => d.valor)));
  const x = (i: number) => m.l + (dados.length === 1 ? w / 2 : (i / (dados.length - 1)) * w);
  const y = (v: number) => m.t + h - (v / topo) * h;
  const linha = dados.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d.valor)}`).join("");
  const area = `${linha}L${x(dados.length - 1)},${m.t + h}L${x(0)},${m.t + h}Z`;
  const passoRotulo = Math.max(1, Math.ceil((dados.length * 46) / w));
  const ultimo = dados.length - 1;

  function mover(e: React.PointerEvent<SVGRectElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - r.left) / r.width;
    setAtivo(Math.round(rel * (dados.length - 1)));
  }

  return (
    <div ref={ref} className="relative">
      <svg
        width={largura}
        height={altura}
        role="img"
        aria-label={`${serie}: de ${dados[0].valor} em ${dados[0].rotulo} a ${dados[ultimo].valor} em ${dados[ultimo].rotulo}`}
        tabIndex={0}
        onFocus={() => setAtivo(ultimo)}
        onBlur={() => setAtivo(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setAtivo((a) => Math.max(0, (a ?? ultimo) - 1));
          if (e.key === "ArrowRight") setAtivo((a) => Math.min(ultimo, (a ?? 0) + 1));
        }}
        className="block overflow-visible rounded-lg"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={m.l + w} y1={y(t)} y2={y(t)} stroke={GRADE} strokeWidth={1} />
            <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={TEXTO_EIXO} className="tabular-nums">
              {t}
            </text>
          </g>
        ))}
        {dados.map((d, i) =>
          i === ultimo || (i % passoRotulo === 0 && ultimo - i >= passoRotulo) ? (
            <text key={d.rotulo} x={x(i)} y={altura - 8} textAnchor="middle" fontSize={11} fill={TEXTO_EIXO}>
              {d.rotulo}
            </text>
          ) : null,
        )}
        <path d={area} fill={COR[0]} fillOpacity={0.1} />
        <path d={linha} fill="none" stroke={COR[0]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {/* rótulo direto só no último ponto */}
        <circle cx={x(ultimo)} cy={y(dados[ultimo].valor)} r={4} fill={COR[0]} stroke="#fff" strokeWidth={2} />
        <text x={x(ultimo) + 8} y={y(dados[ultimo].valor)} dy="0.32em" fontSize={12} fontWeight={700} fill="var(--color-tinta)">
          {dados[ultimo].valor}
        </text>
        {ativo !== null && (
          <g>
            <line x1={x(ativo)} x2={x(ativo)} y1={m.t} y2={m.t + h} stroke="var(--color-tinta-3)" strokeWidth={1} />
            <circle cx={x(ativo)} cy={y(dados[ativo].valor)} r={5} fill={COR[0]} stroke="#fff" strokeWidth={2} />
          </g>
        )}
        <rect x={m.l} y={m.t} width={w} height={h} fill="transparent" onPointerMove={mover} onPointerLeave={() => setAtivo(null)} />
      </svg>
      {ativo !== null && (
        <Dica x={x(ativo)} y={y(dados[ativo].valor)} largura={largura} valor={numero(dados[ativo].valor)} rotulo={`${serie} · ${dados[ativo].rotulo}`} cor={COR[0]} />
      )}
    </div>
  );
}

// ---------- colunas (uma série, categorias ordenadas) ----------

export function GraficoColunas({ dados, serie, altura = 240 }: { dados: { rotulo: string; valor: number }[]; serie: string; altura?: number }) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const [ativo, setAtivo] = useState<number | null>(null);
  const m = { t: 22, r: 8, b: 28, l: 36 };
  const w = largura - m.l - m.r;
  const h = altura - m.t - m.b;
  const { topo, ticks } = escala(Math.max(...dados.map((d) => d.valor)));
  const banda = w / dados.length;
  const larguraBarra = Math.min(24, banda * 0.6);
  const y = (v: number) => m.t + h - (v / topo) * h;
  const maior = dados.reduce((a, d, i) => (d.valor > dados[a].valor ? i : a), 0);

  return (
    <div ref={ref} className="relative">
      <svg width={largura} height={altura} role="img" aria-label={`${serie} por faixa`} className="block overflow-visible">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={m.l + w} y1={y(t)} y2={y(t)} stroke={GRADE} strokeWidth={1} />
            <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={TEXTO_EIXO}>
              {t}
            </text>
          </g>
        ))}
        {dados.map((d, i) => {
          const cx0 = m.l + banda * i + banda / 2;
          const topoBarra = y(d.valor);
          return (
            <g key={d.rotulo}>
              <path
                d={colunaPath(cx0 - larguraBarra / 2, topoBarra, larguraBarra, m.t + h - topoBarra)}
                fill={COR[0]}
                opacity={ativo === null || ativo === i ? 1 : 0.55}
              />
              {i === maior && (
                <text x={cx0} y={topoBarra - 6} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--color-tinta)">
                  {d.valor}
                </text>
              )}
              <text x={cx0} y={altura - 8} textAnchor="middle" fontSize={11} fill={TEXTO_EIXO}>
                {d.rotulo}
              </text>
              <rect
                x={m.l + banda * i}
                y={m.t}
                width={banda}
                height={h}
                fill="transparent"
                tabIndex={0}
                aria-label={`${d.rotulo}: ${d.valor}`}
                onPointerEnter={() => setAtivo(i)}
                onPointerLeave={() => setAtivo(null)}
                onFocus={() => setAtivo(i)}
                onBlur={() => setAtivo(null)}
                className="outline-none"
              />
            </g>
          );
        })}
      </svg>
      {ativo !== null && (
        <Dica
          x={m.l + banda * ativo + banda / 2}
          y={y(dados[ativo].valor)}
          largura={largura}
          valor={numero(dados[ativo].valor)}
          rotulo={`${serie} · ${dados[ativo].rotulo}`}
          cor={COR[0]}
        />
      )}
    </div>
  );
}

// ---------- barras horizontais (uma série, ranking) ----------

export function GraficoBarras({ dados, serie }: { dados: { rotulo: string; valor: number }[]; serie: string }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const max = Math.max(...dados.map((d) => d.valor));
  const total = dados.reduce((s, d) => s + d.valor, 0);
  return (
    <ul className="flex flex-col gap-2.5">
      {dados.map((d, i) => (
        <li
          key={d.rotulo}
          tabIndex={0}
          onPointerEnter={() => setAtivo(i)}
          onPointerLeave={() => setAtivo(null)}
          onFocus={() => setAtivo(i)}
          onBlur={() => setAtivo(null)}
          className="relative grid grid-cols-[minmax(84px,30%)_1fr] items-center gap-3 rounded-lg text-sm outline-none focus-visible:ring-2 focus-visible:ring-turquesa"
          aria-label={`${d.rotulo}: ${d.valor} (${Math.round((d.valor / total) * 100)}%)`}
        >
          <span className="truncate text-tinta-2">{d.rotulo}</span>
          <span className="flex items-center gap-2">
            <span
              className="h-5 rounded-r-[4px] transition-opacity"
              style={{ width: `${(d.valor / max) * 82}%`, background: COR[0], opacity: ativo === null || ativo === i ? 1 : 0.55 }}
            />
            <span className="font-semibold tabular-nums">{d.valor}</span>
          </span>
          {ativo === i && (
            <span className="pointer-events-none absolute -top-1 right-0 z-10 -translate-y-full rounded-xl bg-tinta px-3 py-1.5 text-xs text-white shadow-lg">
              <strong className="text-sm">{Math.round((d.valor / total) * 100)}%</strong> do total de {serie.toLowerCase()}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

// ---------- barras empilhadas horizontais (duas séries) ----------

export function GraficoEmpilhado({
  dados,
  series,
}: {
  dados: { rotulo: string; valores: number[] }[];
  series: string[];
}) {
  const [ativo, setAtivo] = useState<{ linha: number; serie: number } | null>(null);
  const max = Math.max(...dados.map((d) => d.valores.reduce((s, v) => s + v, 0)));
  return (
    <ul className="flex flex-col gap-3">
      {dados.map((d, i) => {
        const total = d.valores.reduce((s, v) => s + v, 0);
        return (
          <li key={d.rotulo} className="relative grid grid-cols-[minmax(84px,30%)_1fr] items-center gap-3 text-sm">
            <span className="truncate text-tinta-2">{d.rotulo}</span>
            <span className="flex items-center gap-2">
              <span className="flex h-5 gap-[2px]" style={{ width: `${(total / max) * 82}%` }}>
                {d.valores.map((v, k) => {
                  const ultimo = k === d.valores.length - 1;
                  return (
                    <span
                      key={k}
                      tabIndex={0}
                      aria-label={`${d.rotulo}, ${series[k]}: ${v}`}
                      onPointerEnter={() => setAtivo({ linha: i, serie: k })}
                      onPointerLeave={() => setAtivo(null)}
                      onFocus={() => setAtivo({ linha: i, serie: k })}
                      onBlur={() => setAtivo(null)}
                      className={cx("h-full outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-tinta", ultimo && "rounded-r-[4px]")}
                      style={{
                        width: `${(v / total) * 100}%`,
                        background: COR[k],
                        opacity: ativo === null || (ativo.linha === i && ativo.serie === k) ? 1 : 0.55,
                      }}
                    />
                  );
                })}
              </span>
              <span className="font-semibold tabular-nums">{total}</span>
            </span>
            {ativo?.linha === i && (
              <span className="pointer-events-none absolute -top-1 right-0 z-10 flex -translate-y-full flex-col rounded-xl bg-tinta px-3 py-1.5 text-white shadow-lg">
                <strong className="text-sm tabular-nums">
                  {d.valores[ativo.serie]} ({Math.round((d.valores[ativo.serie] / total) * 100)}%)
                </strong>
                <span className="flex items-center gap-1.5 text-xs text-white/80">
                  <span className="h-0.5 w-3 rounded-full" style={{ background: COR[ativo.serie] }} />
                  {series[ativo.serie]} · {d.rotulo}
                </span>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

