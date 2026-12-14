"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { agendarAvanco, modoCarrossel, trocarSlide } from "@/lib/carrossel";
import { nomesMeses } from "@/lib/portal";

export interface EventoDoMes {
  slug: string;
  nome: string;
  cor: string;
  festival: boolean;
  dias: number[];
  /** "Faltam 12 dias", "Em andamento · próxima prova amanhã"...; sem texto depois do fim do evento. */
  contagem?: string | null;
}

const listaDias = (dias: number[]) => (dias.length > 1 ? `${dias.slice(0, -1).join(", ")} e ${dias.at(-1)}` : `${dias[0]}`);

/**
 * Eventos do mês acima da grade do calendário, um por vez, deslizando para o lado. O Festival de Verão no visual dele
 * (roxo e logo); os outros no do portal, com a cor do evento. Com mais de um evento, troca sozinho a cada 30 segundos;
 * as bolinhas (dentro da faixa) e as setas do teclado escolhem o evento, e aí a troca automática para de vez nessa visita.
 * Também para com o mouse em cima, com o foco dentro e com a aba escondida; com "reduzir movimento" não troca sozinho e não anima.
 * Com um evento só, fica parado e sem controles. Sem evento no mês, não aparece.
 */
export function CarrosselEventosMes({ eventos, mes }: { eventos: EventoDoMes[]; mes: number }) {
  const [estado, setEstado] = useState({ atual: 0, interagiu: false });
  const { atual, interagiu } = estado;
  const [mouseDentro, setMouseDentro] = useState(false);
  const [focoDentro, setFocoDentro] = useState(false);
  const [abaEscondida, setAbaEscondida] = useState(false);
  const [menosMovimento, setMenosMovimento] = useState(false);
  const modo = modoCarrossel(eventos.length);
  const varios = modo === "carrossel";

  useEffect(() => {
    const consulta = window.matchMedia("(prefers-reduced-motion: reduce)");
    const aplicar = () => setMenosMovimento(consulta.matches);
    const visibilidade = () => setAbaEscondida(document.hidden);
    aplicar();
    visibilidade();
    consulta.addEventListener("change", aplicar);
    document.addEventListener("visibilitychange", visibilidade);
    return () => {
      consulta.removeEventListener("change", aplicar);
      document.removeEventListener("visibilitychange", visibilidade);
    };
  }, []);

  useEffect(
    () =>
      agendarAvanco({ total: eventos.length, menosMovimento, interagiu, mouseDentro, focoDentro, abaEscondida }, () =>
        setEstado((e) => trocarSlide(e, eventos.length, { tipo: "auto" })),
      ),
    [eventos.length, menosMovimento, interagiu, mouseDentro, focoDentro, abaEscondida, atual],
  );

  if (modo === "nada") return null;
  const ir = (i: number) => setEstado((e) => trocarSlide(e, eventos.length, { tipo: "ir", para: i }));
  const nomeMes = nomesMeses[mes - 1];

  return (
    <section
      aria-roledescription={varios ? "carrossel" : undefined}
      aria-label={`Eventos de ${nomeMes}`}
      className="relative overflow-hidden rounded-md"
      onMouseEnter={() => setMouseDentro(true)}
      onMouseLeave={() => setMouseDentro(false)}
      onFocus={() => setFocoDentro(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocoDentro(false);
      }}
      onKeyDown={(e) => {
        if (!varios) return;
        if (e.key === "ArrowRight") ir(atual + 1);
        else if (e.key === "ArrowLeft") ir(atual - 1);
      }}
    >
      <div>
        <div
          aria-live={varios && interagiu ? "polite" : "off"}
          className="flex transition-transform duration-700 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${atual * 100}%)` }}
        >
          {eventos.map((ev, i) => {
            const visivel = i === atual;
            return (
              <div
                key={ev.slug}
                role={varios ? "group" : undefined}
                aria-roledescription={varios ? "slide" : undefined}
                aria-label={varios ? `Slide ${i + 1} de ${eventos.length}: ${ev.nome}` : undefined}
                aria-hidden={!visivel}
                inert={!visivel}
                className={cx(
                  "relative isolate flex w-full shrink-0 flex-col gap-4 overflow-hidden p-4 text-white sm:flex-row sm:items-center sm:p-5",
                  varios && "pb-9 sm:pb-9",
                  ev.festival ? "tema-festival bg-roxo" : "bg-marinho",
                )}
              >
                {ev.festival ? (
                  <>
                    <Image src="/marca/ondas.png" alt="" fill sizes="(min-width: 1152px) 1104px, 100vw" className="-z-10 object-cover opacity-25 mix-blend-soft-light" />
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-white">
                      <Image src="/marca/logo-festival.png" alt="" width={900} height={740} className="h-auto w-12" />
                    </span>
                  </>
                ) : (
                  <>
                    <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: ev.cor }} />
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-white/10 text-white" aria-hidden>
                      <Icone nome="calendario" tamanho={28} />
                    </span>
                  </>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  {ev.contagem && (
                    <p
                      className={cx(
                        "mb-1 inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-0.5 text-xs font-bold",
                        ev.festival ? "bg-amarelo text-marinho" : "bg-white text-marinho",
                      )}
                    >
                      <Icone nome="relogio" tamanho={13} /> {ev.contagem}
                    </p>
                  )}
                  <p className={cx("text-2xl leading-tight", ev.festival ? "titulo" : "font-bold")}>
                    {ev.festival ? "Festival de Verão" : ev.nome} em {nomeMes}
                  </p>
                  <p className="text-sm text-white/90">
                    {ev.dias.length === 1 ? "Dia" : "Dias"} de prova: {listaDias(ev.dias)}.{ev.festival && " Os dias do Festival estão marcados na grade."}
                  </p>
                </div>
                <a
                  href={`/agenda/${ev.slug}`}
                  download
                  className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-md px-3 text-sm font-semibold text-white underline decoration-white/50 underline-offset-4 hover:decoration-white sm:self-auto"
                >
                  <Icone nome="calendario" tamanho={17} /> Adicionar ao meu calendário<span className="sr-only">: todas as provas de {ev.nome} (.ics)</span>
                </a>
                <Link
                  href={`/eventos/${ev.slug}`}
                  className={cx(
                    ev.festival ? botao("festival", "sm") : cx(botao("secundario", "sm"), "border-white bg-white"),
                    "min-h-11 shrink-0 self-start px-5 sm:self-auto",
                  )}
                >
                  {ev.festival ? "Ver o Festival" : "Ver o evento"}
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      {varios && (
        // Bolinhas dentro da faixa, embaixo, alinhadas com a coluna do texto. Alvo de 24 px (WCAG 2.5.8).
        <div className="absolute bottom-2 left-4 flex items-center sm:left-[5.75rem]">
          {eventos.map((ev, i) => (
            <button
              key={ev.slug}
              type="button"
              onClick={() => ir(i)}
              aria-label={`Slide ${i + 1} de ${eventos.length}: ${ev.nome}`}
              aria-current={i === atual || undefined}
              className="group flex h-6 min-w-6 items-center justify-center rounded-full"
            >
              <span
                className={cx(
                  "block h-2 rounded-full transition-all motion-reduce:transition-none",
                  i === atual ? "w-5 bg-white" : "w-2 bg-white/55 group-hover:bg-white/80",
                )}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
