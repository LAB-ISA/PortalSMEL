import { BUSCA_MAXIMO, BUSCA_MINIMO, type ResultadoBusca } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Icone } from "@/components/ui/Icone";
import { ListaVazia } from "@/components/ui/ListaVazia";
import { TopoPagina } from "@/components/ui/Topo";
import { buscarNoSite } from "@/lib/api/busca";
import { ErroApi } from "@/lib/api/cliente";
import { botao } from "@/lib/estilos";
import type { NomeIcone } from "@/lib/tipos";

export const metadata: Metadata = { title: "Buscar no site", robots: { index: false } };

const GRUPOS: { chave: "eventos" | "modalidades" | "projetos" | "noticias"; titulo: string; icone: NomeIcone }[] = [
  { chave: "eventos", titulo: "Eventos", icone: "trofeu" },
  { chave: "modalidades", titulo: "Modalidades", icone: "bola" },
  { chave: "projetos", titulo: "Projetos e escolinhas", icone: "pessoas" },
  { chave: "noticias", titulo: "Notícias", icone: "documento" },
];

function Grupo({ titulo, icone, itens }: { titulo: string; icone: NomeIcone; itens: ResultadoBusca[] }) {
  const id = `busca-${titulo.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="flex items-center gap-2 border-b-2 border-marinho pb-2 text-xl font-bold text-marinho">
        <Icone nome={icone} tamanho={20} /> {titulo}
        <span className="text-sm font-semibold text-tinta-3">({itens.length})</span>
      </h2>
      <ul className="flex flex-col gap-2">
        {itens.map((r) => (
          <li key={r.caminho}>
            <Link href={r.caminho} className="group flex flex-col gap-0.5 rounded-md border border-linha bg-white p-4 hover:border-azul">
              <span className="font-semibold text-marinho group-hover:underline">{r.titulo}</span>
              <span className="line-clamp-2 text-sm text-tinta-2">{r.resumo}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Um campo só para procurar em eventos, modalidades, projetos e notícias. O termo fica na URL (?q=), dá para compartilhar. */
export default async function PaginaBusca({ searchParams }: PageProps<"/busca">) {
  await connection();
  const q = (await searchParams).q;
  const termo = (typeof q === "string" ? q : "").trim().slice(0, BUSCA_MAXIMO);

  let erro: string | null = null;
  let resposta = null;
  if (termo.length >= BUSCA_MINIMO) {
    try {
      resposta = await buscarNoSite(termo);
    } catch (e) {
      if (!(e instanceof ErroApi) || e.status >= 500) throw e;
      erro = e.message;
    }
  } else if (termo) {
    erro = `Digite pelo menos ${BUSCA_MINIMO} letras para buscar.`;
  }
  const grupos = resposta ? GRUPOS.filter((g) => resposta[g.chave].length > 0) : [];

  return (
    <>
      <TopoPagina
        titulo="Buscar no site"
        subtitulo="Eventos, modalidades, projetos e notícias em um lugar só."
        trilha={[{ href: "/", rotulo: "Início" }]}
        onda
      />
      <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 pb-16 pt-4 sm:px-6">
        <form role="search" method="get" action="/busca" className="flex flex-col gap-2">
          <label htmlFor="busca-site" className="text-sm font-semibold text-marinho">
            O que você procura?
          </label>
          <div className="flex gap-2">
            <span className="relative flex-1">
              <Icone nome="busca" tamanho={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-3" />
              <input
                id="busca-site"
                name="q"
                type="search"
                defaultValue={termo}
                minLength={BUSCA_MINIMO}
                maxLength={BUSCA_MAXIMO}
                required
                autoFocus={!termo}
                placeholder="Ex.: surf, natação, escolinha de futebol"
                className="campo pl-10"
              />
            </span>
            <button type="submit" className={botao("principal")}>
              Buscar
            </button>
          </div>
        </form>

        <div aria-live="polite" className="flex flex-col gap-8">
          {erro && <ListaVazia titulo={erro} />}
          {resposta && (
            <p className="text-sm text-tinta-2">
              {resposta.total === 0
                ? ""
                : `${resposta.total} ${resposta.total === 1 ? "resultado" : "resultados"} para “${resposta.termo}”.`}
            </p>
          )}
          {resposta && resposta.total === 0 && (
            <ListaVazia
              titulo={`Nada encontrado para “${resposta.termo}”.`}
              texto="Confira a grafia ou tente uma palavra só (ex.: o nome da modalidade ou do bairro)."
            />
          )}
          {grupos.map((g) => (
            <Grupo key={g.chave} titulo={g.titulo} icone={g.icone} itens={resposta![g.chave]} />
          ))}
        </div>
      </div>
    </>
  );
}
