import { LinhasQuadra } from "./LinhasQuadra";

/**
 * Tela de aviso (página não encontrada, erro): código grande em letra de placar, uma frase clara e o caminho de volta.
 */
export function TelaAviso({
  codigo,
  titulo,
  texto,
  children,
}: {
  codigo: string;
  titulo: string;
  texto: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="relative isolate flex flex-1 items-center overflow-hidden px-4 py-20 sm:px-6">
      <LinhasQuadra className="absolute -right-40 top-1/2 -z-10 h-[38rem] w-[38rem] -translate-y-1/2 text-marinho/[0.05]" />
      <div className="mx-auto flex w-full max-w-3xl flex-col items-start gap-5">
        <span aria-hidden className="font-placar text-[7rem] font-bold leading-none text-azul/20 sm:text-[9rem]">
          {codigo}
        </span>
        <h1 className="text-4xl font-bold leading-tight text-marinho sm:text-5xl">{titulo}</h1>
        <p className="max-w-xl text-lg text-tinta-2">{texto}</p>
        {children && <div className="mt-2 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}

/** Esqueleto de carregamento: blocos cinza no lugar do conteúdo, para a página não "pular" quando chegar. */
export function Esqueleto({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`block animate-pulse rounded-md bg-nevoa motion-reduce:animate-none ${className}`} />;
}
