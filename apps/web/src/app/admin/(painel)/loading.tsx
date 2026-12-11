import { Esqueleto } from "@/components/ui/Aviso";

export default function CarregandoPainel() {
  return (
    <div role="status" aria-label="Carregando" className="flex flex-col gap-6 p-4 sm:p-6 lg:p-8">
      <Esqueleto className="h-10 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Esqueleto key={i} className="h-28" />
        ))}
      </div>
      <Esqueleto className="h-80" />
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
