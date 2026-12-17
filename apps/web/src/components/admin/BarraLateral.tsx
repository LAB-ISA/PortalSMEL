"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MarcaSecretaria } from "@/components/admin/MarcaSecretaria";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { areaAtual, baseEvento, baseProjeto, itemAtivo, secoesEvento } from "@/lib/admin";
import type { NomeIcone } from "@/lib/tipos";

interface Item {
  href: string;
  rotulo: string;
  icone: NomeIcone;
  contador?: number;
  exato?: boolean;
}

export interface AreaMenu {
  slug: string;
  nome: string;
  /** Cor do evento (identidade própria), para a bolinha ao lado do nome. */
  cor?: string;
  contadores?: { documentos: number; espera: number };
}

interface Props {
  /** Quem está logado (componente do servidor com o botão Sair). */
  usuario: React.ReactNode;
  eventos: AreaMenu[];
  projetos: AreaMenu[];
  /** Só a equipe do site (ADMIN) vê notícias, fotos e redes; o gestor de modalidade vê só os documentos. */
  somenteDocumentos?: boolean;
}

/**
 * Menu do painel. Na tela inicial mostra o que vale para o portal inteiro; dentro de um evento ou projeto,
 * mostra só as seções dele, com o caminho de volta para a lista e o nome de onde a pessoa está.
 */
export function BarraLateral(props: Props) {
  return <BarraLateralBase {...props} pathname={usePathname()} />;
}

/** O menu com o caminho por prop: nas rotas dinâmicas o layout mostra esta versão (`pathname=""`) até o caminho chegar. */
/** `carregando`: versão provisória enquanto a sessão e o menu chegam; o botão do menu fica desligado para o toque não se perder. */
export function BarraLateralBase({ usuario, eventos, projetos, somenteDocumentos = false, pathname, carregando = false }: Props & { pathname: string; carregando?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const area = areaAtual(pathname);
  const atual = area ? (area.tipo === "evento" ? eventos : projetos).find((a) => a.slug === area.slug) : undefined;

  let grupos: { titulo: string; itens: Item[] }[];
  if (area?.tipo === "evento" && atual) {
    const base = baseEvento(atual.slug);
    grupos = secoesEvento.map((g) => ({
      titulo: g.titulo,
      itens: g.itens.map((s) => ({
        href: `${base}${s.caminho}`,
        rotulo: s.rotulo,
        icone: s.icone,
        exato: s.caminho === "",
        contador: s.caminho === "/inscricoes" ? atual.contadores?.documentos : s.caminho === "/lista-de-espera" ? atual.contadores?.espera : undefined,
      })),
    }));
  } else if (area?.tipo === "projeto" && atual) {
    grupos = [{ titulo: "Projeto", itens: [{ href: baseProjeto(atual.slug), rotulo: "Turmas e dados", icone: "casa", exato: true }] }];
  } else {
    grupos = [
      { titulo: "Painel", itens: [{ href: "/admin", rotulo: "Eventos e projetos", icone: "casa", exato: true }] },
      {
        titulo: "Portal",
        itens: [
          { href: "/admin/documentos", rotulo: "Documentos", icone: "escudo" },
          ...(somenteDocumentos
            ? []
            : ([
                { href: "/admin/gestores", rotulo: "Gestores", icone: "pessoas" },
                { href: "/admin/atendimento", rotulo: "Atendimento", icone: "busca" },
                { href: "/admin/historico", rotulo: "Histórico", icone: "relogio" },
                { href: "/admin/tipos-documento", rotulo: "Tipos de documento", icone: "certidao" },
                { href: "/admin/noticias", rotulo: "Notícias", icone: "documento" },
                { href: "/admin/fotos", rotulo: "Fotos do site", icone: "upload" },
                { href: "/admin/redes", rotulo: "Redes sociais", icone: "instagram" },
              ] satisfies Item[])),
        ],
      },
    ];
  }

  const cabecalhoArea = atual && (
    <div className="flex flex-col gap-2 border-b border-white/10 px-3 pb-4 [@media(max-height:900px)]:gap-1 [@media(max-height:900px)]:pb-3">
      <Link
        href="/admin"
        onClick={() => setAberto(false)}
        className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-white/85 hover:bg-white/10 hover:text-white [@media(max-height:900px)]:min-h-8"
      >
        <Icone nome="seta" tamanho={16} className="rotate-180" /> Eventos e projetos
      </Link>
      <span className="flex items-center gap-2.5 px-3">
        <span aria-hidden className="size-3 shrink-0 rounded-full ring-2 ring-white/40" style={{ backgroundColor: atual.cor ?? "var(--color-azul)" }} />
        <span className="text-base font-bold leading-snug text-white">{atual.nome}</span>
      </span>
    </div>
  );

  const navegacao = <ListaMenu grupos={grupos} pathname={pathname} aoEscolher={() => setAberto(false)} />;

  const rodape = <div className="border-t border-white/10 p-3 [@media(max-height:900px)]:py-2">{usuario}</div>;

  const marca = (
    <Link href="/admin" aria-label="Painel administrativo da Secretaria de Esporte e Lazer" className="flex items-center bg-white px-4 py-4 [@media(max-height:900px)]:py-3">
      <MarcaSecretaria complemento="Painel administrativo" />
    </Link>
  );

  return (
    <>
      {/* Desktop: barra fixa */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-marinho lg:flex">
        {marca}
        {cabecalhoArea && <div className="pt-4 [@media(max-height:900px)]:pt-3">{cabecalhoArea}</div>}
        {navegacao}
        {rodape}
      </aside>

      {/* Celular e tablet: barra superior + gaveta */}
      <div className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 bg-marinho px-4 lg:hidden">
        <Link href="/admin" aria-label="Painel da Secretaria de Esporte e Lazer" className="flex h-12 items-center rounded-xl bg-white px-3">
          <MarcaSecretaria />
        </Link>
        <button
          type="button"
          onClick={() => setAberto(true)}
          disabled={carregando}
          aria-expanded={aberto}
          aria-controls="gaveta-admin"
          aria-label="Abrir menu"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white disabled:opacity-60"
        >
          <Icone nome="menu" tamanho={24} traco={2.4} />
        </button>
      </div>
      {aberto && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu da administração">
          <button type="button" aria-label="Fechar menu" onClick={() => setAberto(false)} className="absolute inset-0 bg-tinta/60" />
          <div id="gaveta-admin" className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col bg-marinho shadow-2xl">
            <div className="flex items-center justify-between bg-white pr-3">
              {marca}
              <button type="button" onClick={() => setAberto(false)} aria-label="Fechar menu" className="flex h-11 w-11 items-center justify-center rounded-xl text-azul-escuro hover:bg-azul-claro">
                <Icone nome="fechar" tamanho={22} />
              </button>
            </div>
            {cabecalhoArea && <div className="pt-4">{cabecalhoArea}</div>}
            {navegacao}
            {rodape}
          </div>
        </div>
      )}
    </>
  );
}

const CHAVE_GRUPOS = "painel-grupos-abertos";

/** Grupos que a pessoa abriu ou fechou, guardados no navegador (lidos sem quebrar a hidratação: no servidor, nada guardado). */
const avisarGrupos = new Set<() => void>();

function assinarGrupos(aviso: () => void) {
  avisarGrupos.add(aviso);
  window.addEventListener("storage", aviso);
  return () => {
    avisarGrupos.delete(aviso);
    window.removeEventListener("storage", aviso);
  };
}

function lerGrupos(): string {
  try {
    return localStorage.getItem(CHAVE_GRUPOS) ?? "{}";
  } catch {
    return "{}";
  }
}

function guardarGrupos(valor: Record<string, boolean>) {
  try {
    localStorage.setItem(CHAVE_GRUPOS, JSON.stringify(valor));
  } catch {
    /* navegador sem armazenamento: a escolha não fica guardada */
  }
  avisarGrupos.forEach((aviso) => aviso());
}

/**
 * Lista do menu: grupos que abrem e fecham (o da página atual começa aberto; a escolha fica guardada no navegador)
 * e setas em cima e embaixo quando há itens escondidos. A lista rola sem a barra do navegador (`rolagem-discreta`).
 */
function ListaMenu({ grupos, pathname, aoEscolher }: { grupos: { titulo: string; itens: Item[] }[]; pathname: string; aoEscolher: () => void }) {
  const lista = useRef<HTMLElement>(null);
  const textoGrupos = useSyncExternalStore(assinarGrupos, lerGrupos, () => "{}");
  const escolhas = useMemo<Record<string, boolean>>(() => {
    try {
      return JSON.parse(textoGrupos) as Record<string, boolean>;
    } catch {
      return {};
    }
  }, [textoGrupos]);
  const [mais, setMais] = useState({ acima: false, abaixo: false });

  const grupoAtual = grupos.find((g) => g.itens.some((it) => itemAtivo(pathname, it.href, it.exato)))?.titulo;
  // Com um grupo só (ou nenhum ativo), tudo fica aberto: não há o que esconder.
  const estaAberto = (titulo: string) => grupos.length < 3 || titulo === grupoAtual || escolhas[titulo] === true || (escolhas[titulo] === undefined && !grupoAtual);

  const alternar = (titulo: string) => guardarGrupos({ ...escolhas, [titulo]: !estaAberto(titulo) });

  const medir = useCallback(() => {
    const n = lista.current;
    if (!n) return;
    setMais({ acima: n.scrollTop > 4, abaixo: n.scrollTop + n.clientHeight < n.scrollHeight - 4 });
  }, []);

  useEffect(() => {
    const n = lista.current;
    if (!n) return;
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(n);
    for (const filho of Array.from(n.children)) obs.observe(filho);
    return () => obs.disconnect();
  }, [medir, escolhas, grupos]);

  const rolar = (sentido: 1 | -1) => {
    const n = lista.current;
    if (!n) return;
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    n.scrollBy({ top: sentido * n.clientHeight * 0.7, behavior: calmo ? "auto" : "smooth" });
  };

  const seta = "absolute left-1/2 z-10 flex size-8 -translate-x-1/2 items-center justify-center rounded-full bg-white text-marinho shadow-md hover:bg-nevoa";

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <nav
        ref={lista}
        onScroll={medir}
        aria-label="Administração"
        className="rolagem-discreta flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain scroll-py-8 px-3 py-4 [@media(max-height:900px)]:gap-2 [@media(max-height:900px)]:py-3"
      >
        {grupos.map((g) => {
          const abertoGrupo = estaAberto(g.titulo);
          const idLista = `menu-${g.titulo.toLowerCase().replace(/\s+/g, "-")}`;
          const pendentes = g.itens.reduce((t, it) => t + (it.contador ?? 0), 0);
          return (
            <div key={g.titulo} className="flex flex-col gap-0.5">
              {grupos.length < 3 ? (
                <span className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white/60">{g.titulo}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => alternar(g.titulo)}
                  aria-expanded={abertoGrupo}
                  aria-controls={idLista}
                  className="flex min-h-8 items-center gap-2 rounded-lg px-3 text-[11px] font-bold uppercase tracking-[0.08em] text-white/60 hover:text-white"
                >
                  <span className="flex-1 text-left">{g.titulo}</span>
                  {!abertoGrupo && pendentes > 0 && (
                    <span className="min-w-5 rounded-full bg-amarelo px-1.5 text-center text-[11px] font-bold normal-case tracking-normal text-tinta">
                      {pendentes}
                      <span className="sr-only"> pendentes</span>
                    </span>
                  )}
                  <Icone nome="chevron" tamanho={16} className={cx("transition-transform motion-reduce:transition-none", abertoGrupo && "rotate-180")} />
                </button>
              )}
              <ul id={idLista} hidden={!abertoGrupo} className="flex flex-col gap-0.5">
                {g.itens.map((it) => {
                  // Quando dois itens valem (Chaveamento e Controle de Partidas), fica marcado só o mais específico.
                  const sel =
                    itemAtivo(pathname, it.href, it.exato) &&
                    !grupos.some((o) => o.itens.some((x) => x.href.startsWith(`${it.href}/`) && !it.exato && itemAtivo(pathname, x.href, x.exato)));
                  return (
                    <li key={it.href}>
                      <Link
                        href={it.href}
                        onClick={aoEscolher}
                        aria-current={sel ? "page" : undefined}
                        className={cx(
                          "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors lg:min-h-10 [@media(max-height:900px)]:lg:min-h-9",
                          sel ? "bg-white text-marinho" : "text-white/85 hover:bg-white/10 hover:text-white",
                        )}
                      >
                        <Icone nome={it.icone} tamanho={18} />
                        <span className="flex-1">{it.rotulo}</span>
                        {it.contador ? (
                          <span className="min-w-6 rounded-full bg-amarelo px-1.5 py-0.5 text-center text-xs font-bold text-tinta">{it.contador}</span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      {mais.acima && (
        <button type="button" onClick={() => rolar(-1)} aria-label="Ver itens acima" className={cx(seta, "top-1")}>
          <Icone nome="chevron" tamanho={18} traco={2.4} className="rotate-180" />
        </button>
      )}
      {mais.abaixo && (
        <button type="button" onClick={() => rolar(1)} aria-label="Ver mais itens" className={cx(seta, "bottom-1")}>
          <Icone nome="chevron" tamanho={18} traco={2.4} />
        </button>
      )}
    </div>
  );
}
