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
  { href: "/minha-conta/inscricoes", rotulo: "Minhas inscrições" },
  { href: "/minha-conta/documentos", rotulo: "Meus documentos" },
  { href: "/minha-conta/dependentes", rotulo: "Dependentes" },
  { href: "/minha-conta/dados", rotulo: "Meus dados" },
  { href: "/entrar", rotulo: "Entrar ou criar conta" },
];

/** Números de emergência. O Salvamar vem primeiro: as provas do Festival são na praia. */
const numerosUteis = [
  { nome: "Salvamar", numero: "(22) 99993-6638", tel: "+5522999936638" },
  { nome: "SAMU", numero: "192", tel: "192" },
  { nome: "Bombeiros", numero: "193", tel: "193" },
  { nome: "Polícia Militar", numero: "190", tel: "190" },
  { nome: "Guarda Municipal", numero: "153", tel: "153" },
  { nome: "Polícia Civil (124ª DP)", numero: "(22) 99202-1973", tel: "+5522992021973" },
];

const tituloColuna = "mb-1 text-[13px] font-bold uppercase tracking-[0.08em] text-amarelo";
const linkColuna = "inline-flex min-h-11 items-center self-start text-white/75 hover:text-white hover:underline md:min-h-0 md:py-1";

/** Rodapé da Secretaria de Esporte e Lazer, com a identidade da Prefeitura. */
export function Rodape() {
  return (
    <footer className="mt-auto bg-marinho text-white">
      <FioBrasao />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 py-10 md:grid-cols-[1fr_1fr_auto] md:gap-x-8 lg:grid-cols-[1.3fr_1fr_1fr_1.4fr] lg:gap-9 lg:py-12">
          <div className="col-span-2 flex flex-col gap-3 md:col-span-3 lg:col-span-1">
            <span role="img" aria-label="Prefeitura de Saquarema, Secretaria Municipal de Esporte e Lazer, Secretaria Municipal de Governança e Sustentabilidade e LabISA">
              <LogosAlternados escuro />
            </span>
            <p className="max-w-sm text-sm leading-relaxed text-white/75">
              Eventos, projetos e escolinhas esportivas da Prefeitura de Saquarema. Inscrições gratuitas pelo portal.
            </p>
            <Suspense>
              <RedesRodape />
            </Suspense>
          </div>

          <nav aria-label="Seções do portal" className="flex flex-col text-sm md:gap-1">
            <span className={tituloColuna}>Portal</span>
            {secoes.map((l) => (
              <Link key={l.href} href={l.href} className={linkColuna}>
                {l.rotulo}
              </Link>
            ))}
          </nav>

          <nav aria-label="Sua conta" className="flex flex-col text-sm md:gap-1">
            <span className={tituloColuna}>Sua conta</span>
            {conta.map((l) => (
              <Link key={l.href} href={l.href} className={linkColuna}>
                {l.rotulo}
              </Link>
            ))}
          </nav>

          <div className="col-span-2 flex flex-col text-sm md:col-span-1 md:gap-1">
            <span className={tituloColuna}>Atendimento</span>
            {/* Pino na margem do título, na linha do endereço; nome, endereço e link numa margem de texto só, logo depois dele. */}
            <address className="grid grid-cols-[16px_1fr] gap-x-2 not-italic md:gap-y-1">
              <span className="col-start-2 whitespace-nowrap py-1 font-medium text-white">
                Secretaria Municipal de Esporte e Lazer
              </span>
              <Icone nome="pino" tamanho={16} className="self-center text-amarelo" />
              <span className="py-1 text-white/75">Rua Coronel Madureira, 77, Centro - Saquarema, RJ</span>
            </address>
            <a
              href="https://www.saquarema.rj.gov.br/"
              target="_blank"
              rel="noopener noreferrer"
              className={`${linkColuna} ml-6 gap-1.5`}
            >
              Site da Prefeitura
              <Icone nome="seta" tamanho={14} className="-rotate-45" />
              <span className="sr-only">(abre em nova aba)</span>
            </a>
          </div>
        </div>

        <section aria-labelledby="numeros-uteis" className="border-t border-white/10 py-7">
          <h2 id="numeros-uteis" className={`${tituloColuna} mb-4 flex items-center gap-2`}>
            <Icone nome="alerta" tamanho={16} />
            Números úteis (emergência)
          </h2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {numerosUteis.map((n) => (
              <li key={n.nome}>
                <a
                  href={`tel:${n.tel}`}
                  className="flex h-full min-h-11 flex-col rounded-md bg-white/[0.06] p-3 hover:bg-white/[0.12]"
                >
                  <span className="text-sm font-bold">{n.nome}</span>
                  <span className="text-sm tabular-nums text-white/75">{n.numero}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="bg-black/20">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 text-[13px] text-white/70 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>© <Suspense><AnoAtual /></Suspense> Prefeitura Municipal de Saquarema. Secretaria Municipal de Esporte e Lazer.</span>
          <Link href="/privacidade" className="inline-flex min-h-11 items-center text-white/85 hover:text-white hover:underline sm:min-h-0">
            Política de privacidade
          </Link>
          <a href="#" className="inline-flex items-center gap-1 text-white/85 hover:text-white hover:underline">
            Voltar ao topo
            <Icone nome="seta" tamanho={16} className="-rotate-90" />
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

/** Ano do copyright, lido no pedido: `new Date()` no prerender quebra o build. */
async function AnoAtual() {
  await connection();
  return new Date().getFullYear();
}
