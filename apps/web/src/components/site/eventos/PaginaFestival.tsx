import { SecaoFotos } from "@/components/site/galeria/SecaoFotos";
import Image from "next/image";
import { Suspense } from "react";
import Link from "next/link";
import { ListaModalidadesFestival } from "@/components/site/ListaModalidadesFestival";
import { MinhasInscricoesNoEvento } from "@/components/site/eventos/MinhasInscricoesNoEvento";
import { PlacarAoVivo } from "@/components/site/eventos/PlacarAoVivo";
import { fonteVitrine } from "@/components/ui/fonteVitrine";
import { AberturaInicio } from "@/components/site/inicio/AberturaInicio";
import { FaixaModalidades } from "@/components/site/inicio/FaixaModalidades";
import { OndaSaquarema } from "@/components/site/inicio/OndaSaquarema";
import { ParallaxInicio } from "@/components/site/inicio/ParallaxInicio";
import { Icone } from "@/components/ui/Icone";
import { botaoFestival, cx } from "@/lib/estilos";
import type { Evento } from "@/lib/tipos";
import { formatarData, totaisModalidade } from "@/lib/portal";
import { avisoDeInscricoes, proximaAbertura } from "@/lib/abertura";
import { AtualizarNaAbertura } from "@/components/site/AtualizarNaAbertura";

/** Página do Festival de Verão: mantém a identidade própria do Festival (rosa, ondas, logo e a Lilita nos títulos grandes), isolada em .tema-festival. */
export function PaginaFestival({ evento: festival }: { evento: Evento }) {
  const modalidades = festival.modalidades;
  const abertas = modalidades.filter((m) => m.situacao === "aberta");
  const vagasLivres = abertas.reduce((s, m) => s + totaisModalidade(m).restantes, 0);
  // A capa só diz "Inscrições abertas" com a inscrição aberta de verdade (abertura marcada em Dados do evento).
  // Renderizado no pedido (a página faz connection() antes): a hora é a de agora.
  const agora = new Date();
  const aviso = avisoDeInscricoes(festival, agora);
  const proxima = aviso.tipo === "abre" ? proximaAbertura(modalidades.flatMap((m) => m.categorias), agora) : null;
  const titulo =
    aviso.tipo === "aberto" ? "Inscrições abertas" : aviso.tipo === "abre" ? `Inscrições ${aviso.texto.replace("Abre em", "abrem em")}` : aviso.tipo === "em_breve" ? "Inscrições em breve" : "Inscrições encerradas";

  return (
    // .tema-festival devolve as sombras duras só aqui (globals.css); a Lilita fica nos títulos grandes (fonteVitrine).
    <div className="tema-festival">
      <AberturaInicio />
      {proxima && <AtualizarNaAbertura abreEm={proxima} />}

      <ParallaxInicio className="relative overflow-hidden bg-pink-claro">
        {/* Ondas de fundo, desfocadas, atrás do conteúdo. As bordas passam um pouco da tela para o desfoque não mostrar o corte. */}
        <div className="ondas-balanco pointer-events-none absolute -inset-x-6 -bottom-6 z-0" aria-hidden>
          <Image src="/marca/ondas.png" alt="" width={1600} height={554} sizes="100vw" priority className="parallax-ondas block h-auto w-full opacity-70 blur-[6px]" />
        </div>
        {/* O topo ocupa a tela menos o header e a faixa das modalidades, para a faixa já aparecer sem rolar (header 65/77 px; faixa 76 px no celular, 92 px a partir de 768 px). */}
        <div className="relative z-10 mx-auto grid max-w-6xl content-center items-center gap-3 px-4 pb-[10vw] pt-4 min-h-[calc(100svh-65px-76px)] sm:px-6 md:min-h-[calc(100svh-65px-92px)] md:grid-cols-[1.2fr_0.8fr] md:gap-6 md:py-8 lg:min-h-[calc(100svh-77px-92px)] lg:grid-cols-[1.3fr_0.7fr] lg:gap-12">
          <div className="hero-entra order-2 flex flex-col items-center gap-3 text-center md:order-1 md:items-start md:gap-5 md:text-left">
            <span className="rounded-full bg-amarelo px-4 py-1.5 text-sm font-bold tracking-wide text-tinta ring-2 ring-tinta">
              A MELHOR VIBE É AQUI!
            </span>
            <h1 className={`${fonteVitrine} text-[2.125rem] leading-[1.02] text-roxo md:text-[2.875rem] lg:text-[4rem]`}>
              <span className="text-pink-escuro">{titulo}</span> para as provas do verão
            </h1>
            <p className="max-w-lg text-base text-tinta-2 sm:text-lg">Escolha a prova, veja as categorias e garanta sua vaga.</p>
            <ul className="mt-1 grid w-full max-w-[40rem] divide-y divide-linha rounded-[1.25rem] border border-linha bg-white text-left lg:grid-cols-3 lg:divide-x lg:divide-y-0">
              {[
                { icone: "calendario" as const, rotulo: "Quando", valor: festival.periodo },
                { icone: "pino" as const, rotulo: "Onde", valor: festival.local },
                { icone: "joinha" as const, rotulo: "Quanto custa", valor: "em todas as modalidades", destaque: "Grátis" },
              ].map((info) => (
                <li key={info.rotulo} className="flex items-center gap-3 px-4 py-2 md:py-3 lg:px-[18px] lg:py-3.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-pink-claro text-roxo md:size-10">
                    <Icone nome={info.icone} />
                  </span>
                  <span className="flex flex-col text-sm leading-snug">
                    <span className="text-xs text-tinta-3">{info.rotulo}</span>
                    <span className="font-semibold">
                      {info.destaque && <strong className="font-bold text-turquesa-escuro">{info.destaque} </strong>}
                      {info.valor}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="grid w-full grid-cols-2 gap-3 pt-1 sm:flex sm:w-auto sm:flex-wrap">
              <Link href="#modalidades" className={cx(botaoFestival("chamada", "lg"), "max-sm:px-3 max-sm:text-base")}>
                {aviso.tipo === "aberto" ? "Inscreva-se grátis" : "Ver as provas"}
              </Link>
              <Link href="/minha-conta" className={cx(botaoFestival("secundario", "lg"), "max-sm:px-3 max-sm:text-base")}>
                Minhas inscrições
              </Link>
            </div>
            {aviso.tipo === "aberto" && festival.inscricoesAte && (
              <p className="flex items-center gap-2.5 text-sm font-medium text-tinta-2">
                <span className="pulso h-2 w-2 shrink-0 rounded-full bg-turquesa-escuro" aria-hidden />
                Inscrições abertas até {formatarData(festival.inscricoesAte)}
              </p>
            )}
          </div>
          <div className="order-1 flex justify-center md:order-2">
            <div className="parallax-logo relative flex items-center justify-center py-2 md:py-0">
              <span className="absolute inset-0 flex items-center justify-center" aria-hidden>
                <span className="parallax-halo size-[150px] shrink-0 rounded-full bg-white/60 md:size-[300px] lg:size-[440px]" />
              </span>
              <Image
                src="/marca/logo-festival.png"
                alt="Festival de Verão Saquarema"
                width={900}
                height={740}
                priority
                className="flutua relative h-auto w-[140px] drop-shadow-[0_6px_0_rgba(35,31,32,0.18)] md:w-[250px] lg:w-[360px]"
              />
            </div>
          </div>
        </div>
      </ParallaxInicio>

      <FaixaModalidades modalidades={modalidades} />

      <section className="bg-white">
        <div className="mx-auto -mt-2 grid max-w-6xl grid-cols-2 gap-3 px-4 py-8 sm:px-6 md:grid-cols-4">
          {[
            { icone: "bola" as const, valor: String(abertas.length), rotulo: "modalidades abertas" },
            { icone: "pessoas" as const, valor: String(vagasLivres), rotulo: "vagas livres agora" },
            { icone: "calendario" as const, valor: "23 dias", rotulo: "de festival em janeiro" },
            { icone: "joinha" as const, valor: "Gratuita", rotulo: "inscrição em todas as provas" },
          ].map((d) => (
            <div key={d.rotulo} className="flex items-center gap-3 rounded-2xl bg-areia p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-pink-escuro ring-1 ring-linha">
                <Icone nome={d.icone} tamanho={22} />
              </span>
              <span className="flex flex-col">
                <span className="titulo text-2xl leading-none text-tinta">{d.valor}</span>
                <span className="text-xs font-medium text-tinta-3 sm:text-sm">{d.rotulo}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      <Suspense fallback={null}>
        <MinhasInscricoesNoEvento eventoSlug={festival.slug} />
      </Suspense>

      <Suspense fallback={null}>
        <PlacarAoVivo eventoSlug={festival.slug} tema="festival" />
      </Suspense>

      <section id="modalidades" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-10 sm:px-6">
        <div className="mb-6">
          <h2 className={`${fonteVitrine} text-3xl text-roxo sm:text-4xl`}>Modalidades</h2>
          <p className="text-tinta-3">Escolha a prova, veja as categorias e garanta sua vaga.</p>
        </div>
        <ListaModalidadesFestival modalidades={modalidades} />
      </section>

      <Suspense fallback={null}>
        <SecaoFotos eventoSlug={festival.slug} tema="festival" />
      </Suspense>

      {/* Mesmas ondas do topo do Início, nas cores do Festival; a da frente é a cor da seção de baixo. */}
      <div className="relative h-16 md:h-24">
        <OndaSaquarema corFundo="fa2a65" corFrente="faf8f5" />
      </div>
      <section className="-mt-px bg-areia-2">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-6 sm:px-6">
          <h2 className={`${fonteVitrine} mb-6 text-3xl text-roxo sm:text-4xl`}>Como funciona</h2>
          <ol className="grid gap-4 md:grid-cols-4">
            {[
              { cor: "bg-turquesa", titulo: "Crie sua conta", texto: "Com e-mail e CPF. Você confirma pelo link que chega no e-mail." },
              { cor: "bg-amarelo", titulo: "Escolha a categoria", texto: "Veja as vagas de cada categoria. Se lotar, entre na lista de espera." },
              { cor: "bg-laranja", titulo: "Monte sua dupla ou equipe", texto: "Convide os colegas por e-mail. Cada um aceita com o próprio login." },
              { cor: "bg-magenta", titulo: "Envie os documentos", texto: "A organização confere e você recebe a confirmação por e-mail." },
            ].map((p, i) => (
              <li key={p.titulo} className="flex flex-col gap-3 rounded-2xl bg-white p-5 ring-1 ring-linha">
                <span className={`titulo flex h-11 w-11 items-center justify-center rounded-full text-xl text-tinta ring-2 ring-tinta ${p.cor}`}>{i + 1}</span>
                <span className="text-lg font-bold">{p.titulo}</span>
                <span className="text-sm text-tinta-2">{p.texto}</span>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex items-start gap-3 rounded-2xl border-2 border-laranja bg-laranja-claro p-4 text-sm text-laranja-profundo">
            <Icone nome="escudo" tamanho={22} className="mt-0.5 shrink-0" />
            <p>
              <strong>Menores de 18 anos</strong> participam com autorização do responsável, que recebe um link por e-mail para aprovar
              a inscrição.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
