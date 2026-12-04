import type { Metadata } from "next";
import { CardEvento } from "@/components/site/eventos/CardEvento";
import { TopoPagina } from "@/components/ui/Topo";
import { eventos } from "@/lib/dados";
import { ordenarEventos } from "@/lib/portal";

export const metadata: Metadata = { title: "Eventos" };

/**
 * Todos os eventos numa grade só, lado a lado: abertos primeiro, depois em breve e encerrados (ordenarEventos).
 * A situação de cada um aparece na etiqueta do canto do cartão.
 */
export default function PaginaEventos() {
  const ordenados = ordenarEventos(eventos);

  return (
    <>
      <TopoPagina
        titulo="Eventos"
        subtitulo="Competições e eventos esportivos da Secretaria de Esporte e Lazer. A inscrição é feita aqui no portal."
        trilha={[{ href: "/", rotulo: "Início" }]}
        imagem="/fotos/eventos-wsl-de-cima.webp"
        onda
      />
      <section aria-labelledby="lista-eventos" className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">
        <h2 id="lista-eventos" className="mb-8 border-b-2 border-marinho pb-3 text-3xl font-bold text-marinho">
          Inscrições e eventos
        </h2>
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {ordenados.map((e) => (
            <li key={e.slug} className="flex">
              <CardEvento evento={e} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
