import Link from "next/link";
import { CarrosselDestaque, type LaminaDestaque } from "@/components/site/inicio/CarrosselDestaque";
import { Icone } from "@/components/ui/Icone";
import { hrefModalidade, nomesMeses } from "@/lib/portal";
import type { Evento } from "@/lib/tipos";

/** Dia e mês abreviado a partir de "AAAA-MM-DD", sem Date (sem fuso). */
function diaMes(iso: string) {
  const [, mes, dia] = iso.split("-");
  return { dia: String(Number(dia)), mes: nomesMeses[Number(mes) - 1].slice(0, 3) };
}

/**
 * Destaque da home: o carrossel dos eventos (ver CarrosselDestaque e eventosDoCarrossel) ocupa a tela inteira,
 * com o cabeçalho transparente por cima. Logo abaixo, a faixa das próximas provas do primeiro evento.
 * Cada evento usa a própria foto de capa (a de Dados do evento, no painel). `foto` (a da home) só entra no primeiro
 * evento que não tem capa.
 */
export function DestaqueEvento({ eventos, foto }: { eventos: Evento[]; foto?: string }) {
  const evento = eventos[0];
  const provas = [...evento.modalidades].sort((a, b) => a.dataISO.localeCompare(b.dataISO)).slice(0, 5);
  const laminas: LaminaDestaque[] = eventos.map((e, i) => ({
    slug: e.slug,
    nome: e.nome,
    edicao: e.edicao,
    resumo: e.resumo,
    periodo: e.periodo,
    local: e.local,
    situacao: e.situacao,
    imagem: e.imagem || (i === 0 && foto) || undefined,
    // A foto da home (igreja de Itaúna) tem enquadramento próprio para a igreja ficar inteira.
    enquadramento: !e.imagem && i === 0 && foto ? "object-[27%_center] md:object-[50%_22%]" : undefined,
    logo: e.identidade?.logo,
  }));

  return (
    <>
      <CarrosselDestaque laminas={laminas} temProvas={provas.length > 0} />

      {provas.length > 0 && (
        <section id="proximas-provas" aria-labelledby="titulo-provas" className="scroll-mt-16 border-b border-linha bg-white lg:scroll-mt-20">
          <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-4 sm:px-6">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="titulo-provas" className="text-3xl font-bold text-marinho">
                Próximas provas
              </h2>
              <Link
                href={`/eventos/${evento.slug}`}
                className="inline-flex min-h-11 items-center text-sm font-semibold text-azul underline-offset-4 hover:underline"
              >
                Todas as provas do {evento.nome}
              </Link>
            </div>
            <ol className="grid gap-px overflow-hidden rounded-md border border-linha bg-linha sm:grid-cols-2 lg:grid-cols-5">
              {provas.map((m) => {
                const { dia, mes } = diaMes(m.dataISO);
                return (
                  <li key={m.slug} className="bg-white sm:last:odd:col-span-2 lg:last:odd:col-span-1">
                    <Link
                      href={hrefModalidade(m)}
                      className="group grid h-full grid-cols-[3.5rem_1fr_auto] items-center gap-3 px-4 py-3 transition-colors duration-200 hover:bg-nevoa lg:grid-cols-[3.5rem_1fr]"
                    >
                      <span className="flex flex-col items-center rounded-sm bg-marinho py-1 leading-none text-white">
                        <span className="font-placar text-2xl font-bold tabular-nums">{dia}</span>
                        <span className="text-xs font-semibold">{mes}</span>
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="font-placar text-xl font-semibold leading-tight text-marinho">{m.nome}</span>
                        <span className="truncate text-sm text-tinta-3">{m.local}</span>
                      </span>
                      <Icone nome="seta" tamanho={16} className="text-tinta-3 transition-colors group-hover:text-azul lg:hidden" />
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}
    </>
  );
}
