import { Esqueleto } from "@/components/ui/Aviso";

/**
 * Carregando de uma tela da área do evento. A faixa do evento (layout) continua na tela; só o conteúdo da página
 * espera. Sem este limite, a página lê `params` fora de `<Suspense>` e a navegação entre abas do evento trava.
 */
export default function CarregandoAreaEvento() {
  return (
    <div role="status" aria-label="Carregando" className="flex flex-col gap-6">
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
