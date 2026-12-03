import type { Metadata } from "next";
import Link from "next/link";
import { FormularioLoginAdmin } from "@/components/admin/FormularioLoginAdmin";
import { MarcaSecretaria } from "@/components/admin/MarcaSecretaria";
import { Icone } from "@/components/ui/Icone";
import type { NomeIcone } from "@/lib/tipos";

export const metadata: Metadata = { title: "Acesso da organização" };

const recursos: { icone: NomeIcone; texto: string }[] = [
  { icone: "calendario", texto: "Eventos, modalidades e vagas" },
  { icone: "pessoas", texto: "Inscrições e lista de espera" },
  { icone: "certidao", texto: "Análise de documentos" },
  { icone: "grafico", texto: "Relatórios para prestar contas" },
];

/** Linhas de quadra e pista ao fundo, desenhadas na entrada. */
function LinhasQuadra() {
  return (
    <svg
      viewBox="0 0 600 600"
      fill="none"
      aria-hidden
      className="linhas-desenha pointer-events-none absolute -right-40 top-1/2 h-[46rem] w-[46rem] -translate-y-1/2 text-white/10 lg:-right-24"
    >
      <rect x="60" y="120" width="480" height="360" rx="8" stroke="currentColor" strokeWidth="2" pathLength={1} />
      <line x1="300" y1="120" x2="300" y2="480" stroke="currentColor" strokeWidth="2" pathLength={1} />
      <circle cx="300" cy="300" r="60" stroke="currentColor" strokeWidth="2" pathLength={1} />
      <path d="M60 220h70v160H60M540 220h-70v160h70" stroke="currentColor" strokeWidth="2" pathLength={1} />
      <circle cx="300" cy="300" r="250" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 10" />
      <circle cx="300" cy="300" r="290" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 10" />
    </svg>
  );
}

export default function PaginaLoginAdmin() {
  return (
    <div className="grid min-h-dvh bg-areia-2 lg:grid-cols-[1.1fr_1fr]">
      <section className="relative isolate flex flex-col gap-10 overflow-hidden bg-linear-to-br from-azul-escuro via-azul-escuro to-azul px-6 py-6 text-white lg:px-12 lg:py-10">
        {/* Brilhos suaves de fundo */}
        <span aria-hidden className="deriva absolute -left-24 -top-24 -z-10 h-80 w-80 rounded-full bg-verde/30 blur-3xl" />
        <span aria-hidden className="deriva absolute -bottom-32 right-10 -z-10 h-96 w-96 rounded-full bg-azul-claro/20 blur-3xl [animation-delay:-7s]" />
        <LinhasQuadra />

        <Link
          href="/"
          className="entra-cima inline-flex min-h-11 items-center gap-1 self-start rounded-full px-3 text-sm font-bold hover:bg-white/15"
        >
          <Icone nome="seta" tamanho={16} className="rotate-180" /> Site do participante
        </Link>

        <div className="flex flex-1 flex-col justify-center gap-6">
          <span className="entra-cima self-start rounded-2xl bg-white px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.25)] [--atraso:0.1s]">
            <MarcaSecretaria grande />
          </span>
          <div className="entra-cima flex flex-col gap-3 [--atraso:0.2s]">
            <span className="inline-flex items-center gap-2 self-start rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white/90 ring-1 ring-white/20">
              <span className="h-2 w-2 rounded-full bg-verde" /> Área da organização
            </span>
            <h1 className="text-4xl font-bold leading-[1.05] lg:text-6xl">
              Painel da <span className="text-verde-claro">Secretaria</span>
            </h1>
            <p className="max-w-md text-base font-medium text-white/85">
              Tudo o que a Secretaria de Esporte e Lazer organiza, em um só lugar.
            </p>
          </div>
          <ul className="hidden max-w-lg grid-cols-2 gap-3 sm:grid">
            {recursos.map((r, i) => (
              <li
                key={r.texto}
                className="entra-cima flex items-center gap-3 rounded-2xl bg-white/10 p-3 text-sm font-semibold ring-1 ring-white/15 backdrop-blur-sm"
                style={{ "--atraso": `${0.3 + i * 0.08}s` } as React.CSSProperties}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-azul-escuro">
                  <Icone nome={r.icone} tamanho={18} />
                </span>
                {r.texto}
              </li>
            ))}
          </ul>
        </div>

        <p className="entra-cima hidden text-xs font-medium text-white/60 [--atraso:0.6s] lg:block">
          Prefeitura de Saquarema · Secretaria de Esporte e Lazer
        </p>
      </section>

      <section className="flex items-start justify-center px-4 py-10 sm:px-6 lg:items-center">
        <div className="entra-cartao w-full max-w-md rounded-3xl border border-linha bg-white p-6 shadow-[0_20px_60px_rgba(31,79,134,0.15)] sm:p-8">
          <FormularioLoginAdmin />
        </div>
      </section>
    </div>
  );
}
