"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { contarFiltros, hrefCalendario, mudarFiltro, type FiltrosCalendario } from "@/lib/filtrosCalendario";

export interface OpcaoEvento {
  slug: string;
  nome: string;
  cor: string;
  festival: boolean;
  modalidades: { valor: string; rotulo: string }[];
}

interface Props {
  /** Mês aberto na grade (AAAA-MM): os filtros não mudam o mês. */
  mes: string;
  filtros: FiltrosCalendario;
  eventos: OpcaoEvento[];
  /** "Só as minhas inscrições" só aparece para quem está logado. */
  logado: boolean;
}

const FOCAVEIS = 'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

function Marca({ evento }: { evento: Pick<OpcaoEvento, "festival" | "cor"> }) {
  return evento.festival ? (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-linha">
      <Image src="/marca/logo-festival.png" alt="" width={900} height={740} className="h-auto w-5" />
    </span>
  ) : (
    <span className="flex size-6 shrink-0 items-center justify-center" aria-hidden>
      <span className="size-3 rounded-full" style={{ backgroundColor: evento.cor }} />
    </span>
  );
}

/** Uma opção em estilo de rádio (o rádio de verdade, para o teclado e o leitor de tela funcionarem como esperado). */
function Opcao({ nome, valor, marcada, aoEscolher, children }: { nome: string; valor: string; marcada: boolean; aoEscolher: () => void; children: React.ReactNode }) {
  return (
    <label
      className={cx(
        "flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-sm",
        marcada ? "bg-nevoa font-semibold text-marinho" : "text-tinta hover:bg-areia-2",
      )}
    >
      <input type="radio" name={nome} value={valor} checked={marcada} onChange={aoEscolher} className="size-4 shrink-0 accent-marinho" />
      {children}
    </label>
  );
}

/**
 * Botão "Filtros" da linha do mês, com o número de filtros ligados. Abre um painel (no computador, preso ao botão;
 * no celular, uma folha que sobe da base) com Evento, Modalidade (depois de escolher o evento) e Só as minhas inscrições.
 * Cada escolha vale na hora e vai para a URL. Esc, clique fora e "Pronto" fecham; o foco fica preso no painel enquanto aberto.
 */
export function PainelFiltros({ mes, filtros: daUrl, eventos, logado }: Props) {
  const router = useRouter();
  // A escolha aparece marcada na hora; quando a página nova chega com a URL, ela volta a mandar.
  const chaveUrl = hrefCalendario(mes, daUrl);
  const [filtros, setFiltros] = useState(daUrl);
  const [ultimaUrl, setUltimaUrl] = useState(chaveUrl);
  if (ultimaUrl !== chaveUrl) {
    setUltimaUrl(chaveUrl);
    setFiltros(daUrl);
  }
  const [aberto, setAberto] = useState(false);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const painelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const quantos = contarFiltros(filtros);
  const evento = eventos.find((e) => e.slug === filtros.evento);

  const fechar = () => {
    setAberto(false);
    botaoRef.current?.focus();
  };
  const aplicar = (f: FiltrosCalendario) => {
    setFiltros(f);
    router.push(hrefCalendario(mes, f), { scroll: false });
  };
  const mudar = (m: Partial<FiltrosCalendario>) => aplicar(mudarFiltro(filtros, m));

  useEffect(() => {
    if (!aberto) return;
    painelRef.current?.querySelector<HTMLElement>(FOCAVEIS)?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setAberto(false);
        botaoRef.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !painelRef.current) return;
      const focaveis = [...painelRef.current.querySelectorAll<HTMLElement>(FOCAVEIS)];
      const primeiro = focaveis[0];
      const ultimo = focaveis.at(-1);
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault();
        ultimo?.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro?.focus();
      }
    };
    const cliqueFora = (e: PointerEvent) => {
      const alvo = e.target as Node;
      if (!painelRef.current?.contains(alvo) && !botaoRef.current?.contains(alvo)) setAberto(false);
    };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", cliqueFora);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("pointerdown", cliqueFora);
    };
  }, [aberto]);

  return (
    <div className="relative">
      <button
        ref={botaoRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={aberto ? `${id}-painel` : undefined}
        onClick={() => setAberto((a) => !a)}
        className={cx(botao("secundario", "md"), "relative min-h-11 gap-2 px-4")}
      >
        <Icone nome="lista" tamanho={18} /> Filtros
        {quantos > 0 && (
          <span className="absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full bg-marinho text-xs font-bold text-white">
            {quantos}
            <span className="sr-only"> {quantos === 1 ? "filtro ligado" : "filtros ligados"}</span>
          </span>
        )}
      </button>

      {aberto && (
        <>
          {/* Fundo: escurece só no celular; no computador fica transparente e serve para o clique fora. */}
          <div className="fixed inset-0 z-40 bg-marinho/40 sm:bg-transparent" aria-hidden />
          <div
            ref={painelRef}
            id={`${id}-painel`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-titulo`}
            className={cx(
              "fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-xl bg-white shadow-2xl",
              "sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-[min(32rem,75vh)] sm:w-80 sm:rounded-md sm:border sm:border-linha sm:shadow-lg",
            )}
          >
            <div className="flex items-center justify-between border-b border-linha px-4 py-3">
              <h2 id={`${id}-titulo`} className="text-base font-bold text-marinho">
                Filtros
              </h2>
              <button type="button" onClick={fechar} aria-label="Fechar filtros" className="flex size-11 items-center justify-center rounded-full text-tinta-2 hover:bg-nevoa">
                <Icone nome="fechar" tamanho={18} />
              </button>
            </div>

            <div className="flex flex-col gap-5 overflow-y-auto px-2 py-4">
              <fieldset className="flex flex-col gap-0.5">
                <legend className="mb-1 px-3 text-xs font-bold uppercase text-tinta-2">Evento</legend>
                <Opcao nome={`${id}-evento`} valor="" marcada={!filtros.evento} aoEscolher={() => mudar({ evento: undefined })}>
                  Todos os eventos
                </Opcao>
                {eventos.map((e) => (
                  <Opcao key={e.slug} nome={`${id}-evento`} valor={e.slug} marcada={filtros.evento === e.slug} aoEscolher={() => mudar({ evento: e.slug })}>
                    <Marca evento={e} />
                    <span className="min-w-0">{e.festival ? "Festival de Verão" : e.nome}</span>
                  </Opcao>
                ))}
              </fieldset>

              {evento && evento.modalidades.length > 0 && (
                <fieldset className="flex flex-col gap-0.5">
                  <legend className="mb-1 px-3 text-xs font-bold uppercase text-tinta-2">Modalidade</legend>
                  <div className="flex max-h-44 flex-col gap-0.5 overflow-y-auto">
                    <Opcao nome={`${id}-modalidade`} valor="" marcada={!filtros.modalidade} aoEscolher={() => mudar({ modalidade: undefined })}>
                      Todas as modalidades
                    </Opcao>
                    {evento.modalidades.map((m) => (
                      <Opcao
                        key={m.valor}
                        nome={`${id}-modalidade`}
                        valor={m.valor}
                        marcada={filtros.modalidade === m.valor}
                        aoEscolher={() => mudar({ modalidade: m.valor })}
                      >
                        {m.rotulo}
                      </Opcao>
                    ))}
                  </div>
                </fieldset>
              )}

              {logado && (
                <div className="flex min-h-11 items-center justify-between gap-3 px-3">
                  <span id={`${id}-minhas`} className="text-sm font-semibold text-tinta">
                    Só as minhas inscrições
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(filtros.minhas)}
                    aria-labelledby={`${id}-minhas`}
                    onClick={() => mudar({ minhas: !filtros.minhas })}
                    className={cx(
                      "relative h-7 w-12 shrink-0 rounded-full transition-colors motion-reduce:transition-none",
                      filtros.minhas ? "bg-marinho" : "bg-tinta-3",
                    )}
                  >
                    <span
                      className={cx(
                        "absolute top-1 size-5 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none",
                        filtros.minhas ? "left-6" : "left-1",
                      )}
                    />
                  </button>
                </div>
              )}
            </div>

            {/* No celular, o rodapé deixa a direita livre para o botão flutuante de Acessibilidade, que fica por cima de tudo. */}
            <div className="flex items-center gap-4 border-t border-linha py-3 pl-4 pr-24 sm:justify-between sm:pr-4">
              <button
                type="button"
                onClick={() => aplicar({})}
                disabled={quantos === 0}
                className="min-h-11 px-2 text-sm font-semibold text-azul-escuro underline underline-offset-4 disabled:text-tinta-3 disabled:no-underline"
              >
                Limpar
              </button>
              <button type="button" onClick={fechar} className={cx(botao("principal", "md"), "min-h-11 px-6")}>
                Pronto
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
