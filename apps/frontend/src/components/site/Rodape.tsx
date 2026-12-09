import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { LogosAlternados } from "@/components/site/LogosAlternados";
import { Icone } from "@/components/ui/Icone";
import { FioBrasao } from "@/components/ui/Topo";
import { buscarRedes } from "@/lib/api/conteudo";
import { urlInstagram } from "@/lib/redes";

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
];

/** Rodapé da Secretaria de Esporte e Lazer, com a identidade da Prefeitura. */
export function Rodape() {
  return (
    <footer className="mt-auto bg-marinho text-white">
      <FioBrasao />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_auto]">
        <div className="flex flex-col gap-3">
          <span role="img" aria-label="Prefeitura de Saquarema, Secretaria Municipal de Esporte e Lazer, Secretaria Municipal de Governança e Sustentabilidade e LabISA">
            <LogosAlternados escuro />
          </span>
          <p className="max-w-sm text-sm text-white/75">
            Eventos, projetos e escolinhas esportivas da Prefeitura de Saquarema. Inscrições gratuitas pelo portal.
          </p>
          <Suspense>
            <RedesRodape />
          </Suspense>
        </div>
        <nav aria-label="Seções do portal" className="flex flex-col text-sm md:gap-2">
          <span className="mb-1 font-placar text-xl font-semibold text-white">Portal</span>
          {secoes.map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center self-start text-white/75 hover:text-white hover:underline md:min-h-0">
              {l.rotulo}
            </Link>
          ))}
        </nav>
        <nav aria-label="Sua conta" className="flex flex-col text-sm md:gap-2">
          <span className="mb-1 font-placar text-xl font-semibold text-white">Sua conta</span>
          {conta.map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center self-start text-white/75 hover:text-white hover:underline md:min-h-0">
              {l.rotulo}
            </Link>
          ))}
        </nav>
        <div className="flex flex-col items-start gap-2 md:items-end">
          <span className="text-xs font-semibold text-white/75">Realização</span>
          <a
            href="https://www.saquarema.rj.gov.br/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Site da Prefeitura de Saquarema (abre em nova aba)"
            className="rounded-md transition-opacity hover:opacity-80"
          >
            <Image src="/marca/prefeitura-saquarema-branca.png" alt="" width={377} height={396} className="h-20 w-auto" />
          </a>
        </div>
      </div>
    </footer>
  );
}

/** Instagram da Secretaria, o mesmo cadastrado no painel (Redes sociais). Sem cadastro, não mostra nada. */
async function RedesRodape() {
  // Lido no pedido, não no build: sem isso o build pré-renderiza o rodapé e quebra quando a API não está no ar.
  await connection();
  const redes = await buscarRedes().catch(() => null);
  if (!redes?.instagram) return null;
  return (
    <div className="flex gap-2">
      <a
        href={urlInstagram(redes.instagram)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Instagram da Secretaria (abre em nova aba)"
        className="flex h-11 w-11 items-center justify-center rounded-md bg-white/10 hover:bg-white/20"
      >
        <Icone nome="instagram" />
      </a>
    </div>
  );
}
