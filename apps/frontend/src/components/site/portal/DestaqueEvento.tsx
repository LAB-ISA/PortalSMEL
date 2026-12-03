import Link from "next/link";
import { FotoDeFundo } from "@/components/ui/Foto";
import { Icone } from "@/components/ui/Icone";
import { LinhasQuadra } from "@/components/ui/LinhasQuadra";
import { FioBrasao } from "@/components/ui/Topo";
import { hrefModalidade, nomesMeses } from "@/lib/portal";
import type { Evento } from "@/lib/tipos";

/** Dia e mês abreviado a partir de "AAAA-MM-DD", sem Date (sem fuso). */
function diaMes(iso: string) {
  const [, mes, dia] = iso.split("-");
  return { dia: String(Number(dia)), mes: nomesMeses[Number(mes) - 1].slice(0, 3) };
}

/**
 * Destaque da home: o evento principal em letra de placar e, ao lado, o placar das próximas provas.
 * É a peça marcante do portal; o resto da página fica sóbrio.
 */
export function DestaqueEvento({ evento }: { evento: Evento }) {
  const provas = [...evento.modalidades].sort((a, b) => a.dataISO.localeCompare(b.dataISO)).slice(0, 5);
  const aberto = evento.situacao === "aberto";

  return (
    <section aria-labelledby="titulo-destaque" className="relative isolate overflow-hidden bg-marinho text-white">
      {evento.imagem ? (
        <FotoDeFundo src={evento.imagem} priority />
      ) : (
        <LinhasQuadra desenhar className="absolute -left-40 top-1/2 -z-10 h-[52rem] w-[52rem] -translate-y-1/2 text-white/[0.06]" />
      )}
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-14">
        <div className="flex flex-col items-start gap-5">
          {aberto && (
            <span className="inline-flex items-center gap-2 rounded-sm bg-amarelo px-2.5 py-1 text-sm font-bold text-marinho">
              <span className="h-2 w-2 rounded-full bg-marinho" aria-hidden /> Inscrições abertas
            </span>
          )}
          <h1 id="titulo-destaque" className="text-6xl font-bold leading-[0.9] sm:text-7xl lg:text-8xl">
            {evento.nome}
            <span className="block text-white/45">{evento.edicao}</span>
          </h1>
          <p className="max-w-lg text-lg text-white/80">{evento.resumo}</p>
          <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
            <div className="flex flex-col gap-0.5">
              <dt className="text-white/60">Quando</dt>
              <dd className="font-semibold">{evento.periodo}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-white/60">Onde</dt>
              <dd className="font-semibold">{evento.local}</dd>
            </div>
          </dl>
          <div className="mt-1 flex flex-wrap gap-3">
            <Link
              href={`/eventos/${evento.slug}`}
              className="inline-flex min-h-12 items-center rounded-md bg-amarelo px-6 font-bold text-marinho transition-colors hover:bg-white"
            >
              {aberto ? "Fazer inscrição" : "Conhecer o evento"}
            </Link>
            <Link
              href="/calendario"
              className="inline-flex min-h-12 items-center rounded-md border border-white/30 px-6 font-semibold text-white transition-colors hover:border-white hover:bg-white/10"
            >
              Ver calendário
            </Link>
          </div>
        </div>

        {provas.length > 0 && (
          <div className="overflow-hidden rounded-md bg-marinho-2/90 ring-1 ring-white/10 backdrop-blur-sm">
            <h2 className="border-b border-white/10 px-5 py-3 text-xl font-semibold text-white/90">Próximas provas</h2>
            <ol>
              {provas.map((m) => {
                const { dia, mes } = diaMes(m.dataISO);
                return (
                  <li key={m.slug} className="border-b border-white/10 last:border-b-0">
                    <Link href={hrefModalidade(m)} className="group grid grid-cols-[4.5rem_1fr_auto] items-center gap-4 px-5 py-3 transition-colors hover:bg-white/5">
                      <span className="flex flex-col items-center rounded-sm bg-white py-1 leading-none text-marinho">
                        <span className="font-placar text-3xl font-bold tabular-nums">{dia}</span>
                        <span className="text-xs font-semibold">{mes}</span>
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="font-placar text-2xl font-semibold leading-tight">{m.nome}</span>
                        <span className="truncate text-sm text-white/65">{m.local}</span>
                      </span>
                      <Icone nome="seta" tamanho={18} className="text-white/40 transition-colors group-hover:text-amarelo" />
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
      <FioBrasao />
    </section>
  );
}
