import Image from "next/image";
import Link from "next/link";
import { FotoDeFundo } from "@/components/ui/Foto";
import { Icone } from "@/components/ui/Icone";
import { LinhasQuadra } from "@/components/ui/LinhasQuadra";
import { FioBrasao } from "@/components/ui/Topo";
import { cx } from "@/lib/estilos";
import type { Evento, SituacaoEvento } from "@/lib/tipos";
import { formatarData } from "@/lib/portal";
import { proximaAbertura, textoAbertura } from "@/lib/abertura";
import { AtualizarNaAbertura } from "@/components/site/AtualizarNaAbertura";

const etiqueta: Record<SituacaoEvento, { rotulo: string; classe: string }> = {
  aberto: { rotulo: "Inscrições abertas", classe: "bg-amarelo text-marinho" },
  em_breve: { rotulo: "Inscrições em breve", classe: "bg-white/15 text-white ring-1 ring-white/25" },
  encerrado: { rotulo: "Evento encerrado", classe: "bg-white/15 text-white ring-1 ring-white/25" },
};

/**
 * Topo das páginas de evento: foto ao fundo, nome em letra de placar e as informações práticas.
 * A identidade do evento (quando existe) aparece no logo e no fio de cor que fecha o topo.
 */
export function CabecalhoEvento({ evento, acoes }: { evento: Evento; acoes?: React.ReactNode }) {
  const situacao = etiqueta[evento.situacao];
  const proxima = evento.situacao === "em_breve" ? proximaAbertura(evento.modalidades.flatMap((m) => m.categorias), new Date()) : null;
  const info = [
    { rotulo: "Quando", valor: evento.periodo },
    { rotulo: "Onde", valor: evento.local },
    // Abertura marcada no painel (Dados do evento) e ainda por vir.
    ...(evento.situacao === "em_breve" && evento.abreEm && new Date(evento.abreEm) > new Date()
      ? [{ rotulo: "Inscrições", valor: textoAbertura(evento.abreEm).replace("Abre em", "abrem em") }]
      : []),
    ...(evento.situacao !== "encerrado" && evento.inscricoesAte ? [{ rotulo: "Inscrições até", valor: formatarData(evento.inscricoesAte) }] : []),
  ];

  return (
    <section className="relative isolate overflow-hidden bg-marinho text-white">
      {proxima && <AtualizarNaAbertura abreEm={proxima} />}
      {evento.imagem ? (
        <FotoDeFundo src={evento.imagem} priority />
      ) : (
        <LinhasQuadra className="absolute -right-32 top-1/2 -z-10 h-[40rem] w-[40rem] -translate-y-1/2 text-white/[0.07]" />
      )}
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="flex flex-col items-start gap-5">
          <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1 text-sm text-white/70">
            <Link href="/" className="hover:text-white hover:underline">
              Início
            </Link>
            <Icone nome="seta" tamanho={13} />
            <Link href="/eventos" className="hover:text-white hover:underline">
              Eventos
            </Link>
            <Icone nome="seta" tamanho={13} />
            <span aria-current="page" className="font-semibold text-white">
              {evento.nome}
            </span>
          </nav>
          <span className={cx("rounded-sm px-2.5 py-1 text-sm font-bold", situacao.classe)}>{situacao.rotulo}</span>
          <h1 className="text-6xl font-bold leading-[0.9] sm:text-7xl lg:text-8xl">
            {evento.nome}
            <span className="block text-white/45">{evento.edicao}</span>
          </h1>
          <p className="max-w-xl text-lg text-white/80">{evento.resumo}</p>
          <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
            {info.map((i) => (
              <div key={i.rotulo} className="flex flex-col gap-0.5">
                <dt className="text-white/60">{i.rotulo}</dt>
                <dd className="font-semibold">{i.valor}</dd>
              </div>
            ))}
          </dl>
          {acoes && <div className="mt-1 flex flex-wrap gap-3">{acoes}</div>}
        </div>
        {evento.identidade?.logo && (
          <span className="hidden h-56 w-56 items-center justify-center rounded-full bg-white p-6 shadow-[0_20px_60px_rgba(0,0,0,0.3)] lg:flex">
            <Image src={evento.identidade.logo} alt={`Marca do ${evento.nome}`} width={900} height={740} className="h-auto w-full" />
          </span>
        )}
      </div>
      {evento.identidade ? (
        <div aria-hidden className="h-1.5" style={{ backgroundColor: evento.identidade.corPrincipal }} />
      ) : (
        <FioBrasao />
      )}
    </section>
  );
}

/** Botões do topo do evento (sobre o marinho). */
export const botaoTopo = {
  principal: "inline-flex min-h-12 items-center rounded-md bg-amarelo px-6 font-bold text-marinho transition-colors hover:bg-white",
  secundario:
    "inline-flex min-h-12 items-center rounded-md border border-white/30 px-6 font-semibold text-white transition-colors hover:border-white hover:bg-white/10",
};
