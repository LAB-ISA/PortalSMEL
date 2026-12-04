import Link from "next/link";
import { AbasConta } from "@/components/site/conta/AbasConta";
import { Icone } from "@/components/ui/Icone";
import { botao } from "@/lib/estilos";
import { participante } from "@/lib/dados";

/**
 * Área própria da conta, separada do visual das páginas do portal: cartão do perfil com o menu da conta na lateral
 * e o conteúdo de cada seção à direita. No celular o cartão vem primeiro e o menu rola para o lado.
 */
export default function LayoutConta({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-nevoa/60">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <section aria-label="Seu perfil" className="flex flex-col gap-4 rounded-xl border border-linha bg-white p-4 sm:p-5">
            <div className="flex items-center gap-3 lg:flex-col lg:items-start lg:gap-4">
              <span
                aria-hidden
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-marinho font-placar text-3xl font-bold text-white ring-4 ring-azul-claro lg:h-20 lg:w-20 lg:text-5xl"
              >
                {participante.primeiroNome.charAt(0)}
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="font-placar text-2xl font-bold leading-tight text-marinho lg:text-3xl">{participante.nome}</p>
                <p className="truncate text-sm text-tinta-3">{participante.email}</p>
                <p className="flex items-center gap-1 text-sm text-tinta-3">
                  <Icone nome="pino" tamanho={14} /> {participante.cidade}
                </p>
              </div>
            </div>
            <Link href="/eventos" className={`${botao("principal", "sm")} w-full`}>
              <Icone nome="mais" tamanho={16} /> Nova inscrição
            </Link>
            <div className="border-t border-linha pt-3">
              <AbasConta />
            </div>
          </section>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
