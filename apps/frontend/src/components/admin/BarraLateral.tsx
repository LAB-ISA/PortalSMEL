"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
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

  const navegacao = (
    <nav aria-label="Administração" className="rolagem-discreta flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-3 py-5 [@media(max-height:900px)]:gap-3 [@media(max-height:900px)]:py-3">
      {grupos.map((g) => (
        <div key={g.titulo} className="flex flex-col gap-1 [@media(max-height:900px)]:gap-0.5">
          <span className="px-3 text-xs font-semibold uppercase tracking-wider text-white/80">{g.titulo}</span>
          {g.itens.map((it) => {
            const sel = itemAtivo(pathname, it.href, it.exato);
            return (
              <Link
                key={it.href}
                href={it.href}
                onClick={() => setAberto(false)}
                aria-current={sel ? "page" : undefined}
                className={cx(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.95rem] font-semibold transition-colors [@media(max-height:900px)]:min-h-9",
                  sel ? "bg-white text-marinho" : "text-white/85 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icone nome={it.icone} tamanho={20} />
                <span className="flex-1">{it.rotulo}</span>
                {it.contador ? (
                  <span className="min-w-6 rounded-full bg-amarelo px-1.5 py-0.5 text-center text-xs font-bold text-tinta">{it.contador}</span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const rodape = (
    <div className="flex flex-col gap-1 border-t border-white/10 p-3 [@media(max-height:900px)]:gap-0 [@media(max-height:900px)]:py-2">
      <Link href="/" className="flex min-h-11 [@media(max-height:900px)]:min-h-9 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-white/80 hover:bg-white/10">
        <Icone nome="olho" tamanho={18} /> Ver site do participante
      </Link>
      <Link href="/admin/trocar-senha" className="flex min-h-11 [@media(max-height:900px)]:min-h-9 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-white/80 hover:bg-white/10">
        <Icone nome="escudo" tamanho={18} /> Trocar senha
      </Link>
      {usuario}
    </div>
  );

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
