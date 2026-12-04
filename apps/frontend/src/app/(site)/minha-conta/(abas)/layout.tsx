import Link from "next/link";
import { AbasConta } from "@/components/site/conta/AbasConta";
import { botaoTopo } from "@/components/site/eventos/CabecalhoEvento";
import { LinhasQuadra } from "@/components/ui/LinhasQuadra";
import { FioBrasao } from "@/components/ui/Topo";
import { participante } from "@/lib/dados";

/** Área da conta: o perfil no topo, as abas logo abaixo e o conteúdo de cada aba. */
export default function LayoutConta({ children }: { children: React.ReactNode }) {
  return (
    <>
      <section aria-label="Seu perfil" className="relative isolate overflow-hidden bg-marinho text-white">
        <LinhasQuadra className="absolute -right-32 top-1/2 -z-10 h-[34rem] w-[34rem] -translate-y-1/2 text-white/[0.07] sm:right-0" />
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 pt-8 sm:px-6 sm:pt-10">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4 sm:gap-5">
              <span
                aria-hidden
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white font-placar text-4xl font-bold text-marinho ring-4 ring-white/20 sm:h-20 sm:w-20 sm:text-5xl"
              >
                {participante.primeiroNome.charAt(0)}
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="font-placar text-4xl font-bold leading-none sm:text-5xl">{participante.nome}</p>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/80">
                  <span className="flex items-center gap-1.5">
                    <span className="sr-only">E-mail: </span>
                    {participante.email}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="sr-only">Cidade: </span>
                    {participante.cidade}
                  </span>
                </p>
              </div>
            </div>
            <Link href="/eventos" className={botaoTopo.principal}>
              Nova inscrição
            </Link>
          </div>
          <AbasConta />
        </div>
        <FioBrasao />
      </section>
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</div>
    </>
  );
}
