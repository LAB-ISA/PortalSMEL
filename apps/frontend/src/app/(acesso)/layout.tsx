import Image from "next/image";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";

/** Páginas curtas fora do site (entrar, senha, confirmação, convite, autorização), com a identidade da Secretaria. */
export default function LayoutAcesso({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-nevoa">
      <header className="border-b border-linha bg-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="Secretaria de Esporte e Lazer de Saquarema, página inicial" className="rounded-lg">
            <Image
              src="/marca/secretaria-esporte-lazer.png"
              alt=""
              width={1704}
              height={428}
              priority
              className="h-10 w-auto sm:h-12"
            />
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center gap-1 rounded-md px-3 text-sm font-bold text-azul hover:bg-azul-claro">
            <Icone nome="seta" tamanho={16} className="rotate-180" /> Voltar ao site
          </Link>
        </div>
      </header>
      <main id="conteudo" className="flex flex-1 justify-center px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
      <footer className="border-t-4 border-azul bg-marinho px-4 py-5 text-center text-xs text-white/80">
        Secretaria Municipal de Esporte e Lazer · Prefeitura de Saquarema
      </footer>
    </div>
  );
}
