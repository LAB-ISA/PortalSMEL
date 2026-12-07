import { cx } from "@/lib/estilos";

/** Coluna das telas de acesso: título fora do cartão e o cartão com o formulário. */
export function CartaoAcesso({ children, largo = false }: { children: React.ReactNode; largo?: boolean }) {
  return <div className={cx("flex w-full flex-col gap-7", largo ? "max-w-lg" : "max-w-md")}>{children}</div>;
}

/** Título em caixa alta com o traço de destaque, como no restante dos acessos da Prefeitura. */
export function TituloAcesso({ titulo, subtitulo }: { titulo: string; subtitulo?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="acesso-revela font-placar text-4xl font-bold uppercase leading-none tracking-tight text-marinho sm:text-5xl">
        <span>{titulo}</span>
      </h1>
      {subtitulo && (
        <p className="entra-cima text-tinta-2 [--atraso:0.25s]">{subtitulo}</p>
      )}
      <span aria-hidden className="acesso-traco mt-2 h-1 w-14 rounded-full bg-azul [--atraso:0.35s]" />
    </div>
  );
}

/** Cartão branco do formulário; os filhos entram em cascata. */
export function CaixaAcesso({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cx("entra-cartao rounded-2xl border border-linha bg-white p-6 shadow-[0_18px_50px_rgba(15,47,87,0.08)] sm:p-8", className)}>
      {children}
    </div>
  );
}

/** Esqueleto enquanto o conteúdo que depende da URL carrega. */
export function CartaoAcessoCarregando() {
  return (
    <CartaoAcesso>
      <div aria-hidden className="flex animate-pulse flex-col gap-3">
        <div className="h-11 w-1/2 rounded bg-white" />
        <div className="h-4 w-3/4 rounded bg-white" />
      </div>
      <div aria-hidden className="flex animate-pulse flex-col gap-4 rounded-2xl border border-linha bg-white p-6 sm:p-8">
        <div className="h-12 rounded bg-nevoa" />
        <div className="h-12 rounded bg-nevoa" />
        <div className="h-14 rounded bg-nevoa" />
      </div>
      <span className="sr-only">Carregando…</span>
    </CartaoAcesso>
  );
}
