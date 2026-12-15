"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fonteVitrine } from "@/components/ui/fonteVitrine";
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

const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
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
                  "relative isolate flex w-full shrink-0 flex-col gap-3 overflow-hidden p-4 text-white sm:flex-row sm:items-center sm:gap-4",
                  varios && "pb-9 sm:pb-9",
                  ev.festival ? "tema-festival bg-roxo" : "bg-marinho",
                )}
              >
                {ev.festival ? (
                  <>
                    <Image src="/marca/ondas.png" alt="" fill sizes="(min-width: 1152px) 1104px, 100vw" className="-z-10 object-cover opacity-25 mix-blend-soft-light" />
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white sm:size-14">
                      <Image src="/marca/logo-festival.png" alt="" width={900} height={740} className="h-auto w-9 sm:w-11" />
                    </span>
                  </>
                ) : (
                  <>
                    <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: ev.cor }} />
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white/10 text-white sm:size-14" aria-hidden>
                      <Icone nome="calendario" tamanho={24} />
                    </span>
                  </>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className={cx("leading-tight", ev.festival ? cx(fonteVitrine, "text-2xl sm:text-[1.75rem]") : "text-xl font-bold sm:text-2xl")}>
                    {ev.festival ? "Festival de Verão" : ev.nome} em {nomeMes}
                  </p>
                  <p className="text-sm text-white/90">
                    {ev.dias.length === 1 ? "Prova no dia" : "Provas nos dias"} {listaDias(ev.dias)}
                    {ev.contagem && <span className="font-semibold text-white"> · {minuscula(ev.contagem)}</span>}
                  </p>
                </div>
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
        <div className="absolute bottom-2 left-4 flex items-center sm:left-[5.5rem]">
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
