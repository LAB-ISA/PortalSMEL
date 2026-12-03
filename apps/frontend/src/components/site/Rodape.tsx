import Image from "next/image";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";

const secoes = [
  { href: "/eventos", rotulo: "Eventos" },
  { href: "/projetos", rotulo: "Projetos e escolinhas" },
  { href: "/calendario", rotulo: "Calendário" },
  { href: "/resultados", rotulo: "Resultados" },
  { href: "/noticias", rotulo: "Notícias" },
];

const conta = [
  { href: "/minha-conta", rotulo: "Minhas inscrições" },
  { href: "/minha-conta/documentos", rotulo: "Meus documentos" },
  { href: "/admin/login", rotulo: "Área administrativa" },
];

/** Rodapé da Secretaria de Esporte e Lazer, com a identidade da Prefeitura. */
export function Rodape() {
  return (
    <footer className="mt-auto bg-azul-escuro text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_auto]">
        <div className="flex flex-col gap-3">
          <span className="text-xl font-bold">Secretaria de Esporte e Lazer</span>
          <p className="max-w-sm text-sm text-white/85">
            Eventos, projetos e escolinhas esportivas da Prefeitura de Saquarema. Inscrições gratuitas pelo portal.
          </p>
          <div className="flex gap-2">
            <a href="#" aria-label="Instagram da Secretaria" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
              <Icone nome="instagram" />
            </a>
            <a href="#" aria-label="WhatsApp da Secretaria" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
              <Icone nome="whatsapp" />
            </a>
            <a href="#" aria-label="E-mail da Secretaria" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
              <Icone nome="email" />
            </a>
          </div>
        </div>
        <nav aria-label="Seções do portal" className="flex flex-col gap-2 text-sm font-semibold">
          {secoes.map((l) => (
            <Link key={l.href} href={l.href} className="text-white/90 hover:text-white hover:underline">
              {l.rotulo}
            </Link>
          ))}
        </nav>
        <nav aria-label="Sua conta" className="flex flex-col gap-2 text-sm font-semibold">
          {conta.map((l) => (
            <Link key={l.href} href={l.href} className="text-white/90 hover:text-white hover:underline">
              {l.rotulo}
            </Link>
          ))}
        </nav>
        <div className="flex flex-col items-start gap-2 md:items-end">
          <span className="text-xs font-semibold text-white/75">Realização</span>
          {/* O logo tem cores próprias: fica sobre um fundo branco para não perder contraste. */}
          <span className="rounded-2xl bg-white px-4 py-3">
            <Image src="/marca/prefeitura-saquarema.png" alt="Prefeitura de Saquarema" width={1000} height={338} className="h-auto w-44" />
          </span>
        </div>
      </div>
      <p className="border-t border-white/15 px-4 py-4 text-center text-xs text-white/75">
        Protótipo visual com dados fictícios. Nenhuma inscrição real é feita aqui.
      </p>
    </footer>
  );
}
