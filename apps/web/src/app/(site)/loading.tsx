import { Esqueleto } from "@/components/ui/Aviso";

export default function CarregandoSite() {
  return (
    <div role="status" aria-label="Carregando a página">
      <div className="bg-marinho">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pb-12 pt-8 sm:px-6">
          <span aria-hidden className="block h-4 w-40 animate-pulse rounded-md bg-white/15 motion-reduce:animate-none" />
          <span aria-hidden className="block h-12 w-2/3 animate-pulse rounded-md bg-white/15 motion-reduce:animate-none sm:h-16" />
          <span aria-hidden className="block h-5 w-1/2 animate-pulse rounded-md bg-white/10 motion-reduce:animate-none" />
        </div>
      </div>
      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-3 rounded-md border border-linha bg-white p-4">
            <Esqueleto className="aspect-[16/10] w-full" />
            <Esqueleto className="h-7 w-3/4" />
            <Esqueleto className="h-4 w-full" />
            <Esqueleto className="h-4 w-2/3" />
          </div>
        ))}
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
