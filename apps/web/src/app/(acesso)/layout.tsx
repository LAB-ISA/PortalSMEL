import Image from "next/image";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { LinhasQuadra } from "@/components/ui/LinhasQuadra";

/** Painel de boas-vindas (só no computador): abre como cortina, com círculos, linhas de quadra e a onda embaixo. */
function PainelBoasVindas() {
  return (
    <section
      aria-hidden
      className="acesso-painel relative isolate hidden min-h-dvh overflow-hidden bg-linear-to-br from-marinho via-azul-escuro to-azul text-white lg:flex lg:flex-col lg:items-center lg:justify-center"
    >
      <span className="acesso-circulo absolute -left-24 -top-24 -z-10 [--atraso:0s]">
        <span className="deriva block h-80 w-80 rounded-full bg-white/8" />
      </span>
      <span className="acesso-circulo absolute left-1/2 top-1/2 -z-10 -translate-x-1/2 -translate-y-1/2 [--atraso:0.1s]">
        <span className="block h-[30rem] w-[30rem] rounded-full bg-white/6 ring-1 ring-white/10" />
      </span>
      <span className="acesso-circulo absolute -bottom-20 -right-24 -z-10 [--atraso:0.2s]">
        <span className="deriva block h-80 w-80 rounded-full bg-verde/25 [animation-delay:-6s]" />
      </span>
      <LinhasQuadra desenhar className="absolute left-1/2 top-1/2 -z-10 h-[44rem] w-[44rem] -translate-x-1/2 -translate-y-1/2 text-white/10" />

      <div className="flex max-w-lg flex-col items-center gap-5 px-8 text-center">
        <Image
          src="/marca/secretaria-esporte-lazer-branca.png"
          alt=""
          width={1704}
          height={428}
          priority
          className="acesso-logo h-16 w-auto [--atraso:0.1s]"
        />
        <p className="flex flex-col gap-1 font-placar font-bold uppercase leading-none">
          <span className="acesso-revela text-3xl tracking-tight">
            <span style={{ "--atraso": "0.25s" } as React.CSSProperties}>Bem-vindo ao portal</span>
          </span>
          <span className="acesso-revela whitespace-nowrap text-5xl tracking-tight text-amarelo xl:text-6xl">
            <span style={{ "--atraso": "0.37s" } as React.CSSProperties}>Esporte e Lazer</span>
          </span>
        </p>
        <p className="entra-cima max-w-sm text-base font-medium text-white/85 [--atraso:0.5s]">
          Inscrições nos eventos, matrículas nas escolinhas e seus documentos, num lugar só.
        </p>
        <p className="entra-cima flex items-center gap-2 text-sm font-semibold text-verde-claro [--atraso:0.6s]">
          <Icone nome="ondas" tamanho={18} /> Saquarema, cidade do esporte <Icone nome="ondas" tamanho={18} />
        </p>
      </div>

      <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="acesso-onda absolute inset-x-0 bottom-0 h-20 w-full text-nevoa">
        <path d="M0 70 C 200 20, 400 110, 600 70 S 1000 20, 1200 60 L1200 120 L0 120 Z" fill="currentColor" />
      </svg>
    </section>
  );
}

/** Páginas curtas fora do site (entrar, senha, confirmação, convite, autorização), com a identidade da Secretaria. */
export default function LayoutAcesso({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-dvh overflow-x-clip bg-nevoa lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] lg:bg-marinho">
      <PainelBoasVindas />
      <div className="acesso-lado-claro relative flex min-h-dvh flex-col bg-nevoa">
        <span aria-hidden className="acesso-encontro absolute inset-y-0 -left-px hidden w-1 bg-linear-to-b from-transparent via-white to-transparent shadow-[0_0_24px_6px_rgba(255,255,255,0.6)] lg:block" />
        <main id="conteudo" className="flex flex-1 flex-col items-center px-4 py-8 sm:px-6 sm:py-12 lg:justify-center">
          <Link href="/" aria-label="Secretaria de Esporte e Lazer de Saquarema, página inicial" className="acesso-logo mb-8 rounded-lg lg:hidden">
            <Image src="/marca/secretaria-esporte-lazer.png" alt="" width={1704} height={428} priority className="h-12 w-auto" />
          </Link>
          {children}
          <div className="entra-cima mt-8 flex w-full max-w-md flex-col items-center gap-5 [--atraso:0.8s]">
            <div className="flex w-full items-center gap-4 text-sm text-tinta-3">
              <span className="h-px flex-1 bg-linha" />
              ou
              <span className="h-px flex-1 bg-linha" />
            </div>
            <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-azul underline underline-offset-4 hover:bg-azul-claro">
              <Icone nome="seta" tamanho={16} className="rotate-180" /> Voltar ao site
            </Link>
          </div>
        </main>
        <footer className="px-4 pb-6 text-center text-xs text-tinta-3">Secretaria Municipal de Esporte e Lazer · Prefeitura de Saquarema</footer>
      </div>
    </div>
  );
}
