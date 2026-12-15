"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { Icone } from "@/components/ui/Icone";
import { blocosVisiveis, type BlocoDoDia } from "@/lib/blocosDoDia";
import { cx } from "@/lib/estilos";
import { horaInicio, type ItemAgenda } from "@/lib/portal";

/** Prova do dia com a inscrição de quem está logado (se houver). */
export type ProvaDoDia = ItemAgenda & { inscricao: { situacao: string; href: string } | null };

/** Festival no rosa escuro dele (5,8:1 com o branco); os outros na cor do evento, escurecida. */
const fundoDoBloco = (b: Pick<BlocoDoDia, "festival" | "cor">) =>
  b.festival ? "var(--color-pink-escuro)" : `color-mix(in srgb, ${b.cor} 85%, black)`;

function MarcaInscrito({ cor }: { cor: string }) {
  return (
    <span aria-hidden className="ml-auto flex size-3.5 shrink-0 items-center justify-center rounded-full bg-white" style={{ color: cor }}>
      <Icone nome="check" tamanho={10} traco={3.4} />
    </span>
  );
}

/**
 * Conteúdo de um dia da grade do Calendário. Um bloco por evento: o evento com várias provas no dia vira
 * "Festival de Verão · 5 provas", e o evento com uma prova mostra o nome e a hora dela. Assim nenhum evento some
 * atrás do "+mais". Clicar no número do dia, num bloco ou no "+N eventos" abre o painel com todas as provas do dia.
 */
export function DiaDaGrade({
  dia,
  rotulo,
  blocos,
  classeNumero,
}: {
  dia: number;
  /** "7 de fevereiro: Festival de Verão, 5 provas; Corrida de Verão, 1 prova". */
  rotulo: string;
  blocos: BlocoDoDia<ProvaDoDia>[];
  classeNumero: string;
}) {
  const painel = useRef<HTMLDialogElement>(null);
  const origem = useRef<HTMLElement | null>(null);
  const { visiveis, escondidos } = blocosVisiveis(blocos);
  const total = blocos.reduce((n, b) => n + b.provas.length, 0);

  function abrir(e: React.MouseEvent<HTMLElement>) {
    origem.current = e.currentTarget;
    painel.current?.showModal();
  }
  function fechar() {
    painel.current?.close();
  }

  if (blocos.length === 0) {
    return (
      <div className="flex justify-center">
        <span className={cx("flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold", classeNumero)}>{dia}</span>
      </div>
    );
  }

  return (
    <>
      {/* Número do dia: abre o painel. No celular, os pontos das provas ficam dentro do mesmo botão. */}
      <button
        type="button"
        onClick={abrir}
        aria-haspopup="dialog"
        aria-label={`${rotulo}. Ver as provas do dia`}
        className="flex w-full flex-col items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-azul"
      >
        <span className={cx("flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold", classeNumero)}>{dia}</span>
        <span className="mt-1 flex flex-wrap justify-center gap-1 sm:hidden" aria-hidden>
          {blocos.flatMap((b) => b.provas).map((p) => (
            <span key={p.href} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: p.cor }} />
          ))}
        </span>
      </button>

      {/* Computador: um bloco por evento, no máximo 3 linhas, para a altura da linha não mudar. */}
      <ul className="mt-1 hidden flex-col gap-0.5 sm:flex" aria-hidden>
        {visiveis.map((b) => {
          const cor = fundoDoBloco(b);
          const inscrito = b.provas.some((p) => p.inscricao);
          const uma = b.provas.length === 1 ? b.provas[0] : null;
          return (
            <li key={b.eventoSlug}>
              <button
                type="button"
                tabIndex={-1}
                onClick={abrir}
                className="flex w-full flex-col rounded px-1.5 py-0.5 text-left text-xs leading-tight text-white hover:brightness-110"
                style={{ backgroundColor: cor }}
              >
                <span className="flex w-full min-w-0 items-center gap-1">
                  <span className="truncate font-semibold">{uma ? uma.titulo : b.evento}</span>
                  {inscrito && <MarcaInscrito cor={cor} />}
                </span>
                <span className="truncate text-[0.7rem] text-white">
                  {uma ? horaInicio(uma.horario) || b.evento : `${b.provas.length} provas`}
                </span>
              </button>
            </li>
          );
        })}
        {escondidos > 0 && (
          <li>
            <button type="button" tabIndex={-1} onClick={abrir} className="px-1.5 text-xs font-semibold text-tinta-2 hover:underline">
              +{escondidos} {escondidos === 1 ? "evento" : "eventos"}
            </button>
          </li>
        )}
      </ul>

      {/* Painel do dia. <dialog> modal: prende o foco, fecha no Esc; o clique fora (no fundo) também fecha. */}
      <dialog
        ref={painel}
        aria-label={rotulo}
        onClick={(e) => e.target === e.currentTarget && fechar()}
        onClose={() => origem.current?.focus()}
        className={cx(
          "m-auto w-full max-w-md rounded-xl bg-white p-0 text-left text-tinta shadow-xl backdrop:bg-tinta/40",
          // Celular: folha que sobe da base.
          "max-sm:mb-0 max-sm:max-h-[85dvh] max-sm:max-w-none max-sm:rounded-b-none",
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-linha px-5 py-4">
          <div>
            <p className="text-lg font-bold text-marinho">{rotulo.split(":")[0]}</p>
            <p className="text-sm text-tinta-2">
              {total} {total === 1 ? "prova" : "provas"} em {blocos.length} {blocos.length === 1 ? "evento" : "eventos"}
            </p>
          </div>
          <button
            type="button"
            onClick={fechar}
            aria-label="Fechar"
            className="flex size-10 shrink-0 items-center justify-center rounded-full text-tinta-2 hover:bg-nevoa"
          >
            <Icone nome="fechar" tamanho={20} />
          </button>
        </div>
        <div className="max-h-[65dvh] overflow-y-auto px-5 pb-5">
          {blocos.map((b) => (
            <section key={b.eventoSlug} aria-label={b.evento} className="pt-4">
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide" style={{ color: fundoDoBloco(b) }}>
                {b.festival ? (
                  <Image src="/marca/logo-festival.png" alt="" width={900} height={740} className="h-auto w-8" />
                ) : (
                  <span className="h-4 w-1.5 rounded-full" style={{ backgroundColor: fundoDoBloco(b) }} aria-hidden />
                )}
                {b.evento}
              </h3>
              <ul className="mt-2 divide-y divide-linha">
                {b.provas.map((p) => (
                  <li key={p.href} className="flex flex-col gap-1 py-2.5">
                    <Link href={p.href} className="font-semibold text-tinta hover:underline">
                      {p.titulo}
                    </Link>
                    <span className="text-sm text-tinta-2">
                      {[horaInicio(p.horario) && `Às ${horaInicio(p.horario)}`, p.local].filter(Boolean).join(" · ")}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {p.inscricao && (
                        <Link
                          href={p.inscricao.href}
                          className="inline-flex items-center gap-1 rounded-sm bg-verde-claro px-1.5 py-0.5 text-xs font-bold text-verde-escuro hover:underline"
                        >
                          <Icone nome="check" tamanho={12} traco={2.6} /> Inscrito · {p.inscricao.situacao}
                        </Link>
                      )}
                      <a
                        href={`/agenda/${p.eventoSlug}/${p.modalidadeSlug}`}
                        download
                        className="inline-flex items-center gap-1 text-xs font-semibold text-azul-escuro underline underline-offset-4"
                      >
                        <Icone nome="calendario" tamanho={13} /> Adicionar ao calendário<span className="sr-only">: {p.titulo} (.ics)</span>
                      </a>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </dialog>
    </>
  );
}
