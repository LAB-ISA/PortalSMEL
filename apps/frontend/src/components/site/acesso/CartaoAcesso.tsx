import { cx } from "@/lib/estilos";

/** Cartão branco das telas de acesso (entrar, senha, confirmação). */
export function CartaoAcesso({ children, largo = false }: { children: React.ReactNode; largo?: boolean }) {
  return (
    <div className={cx("w-full self-start rounded-3xl border-2 border-tinta bg-white p-6 shadow-solida sm:mt-4 sm:p-8", largo ? "max-w-lg" : "max-w-md")}>
      {children}
    </div>
  );
}

/** Esqueleto enquanto o conteúdo que depende da URL carrega. */
export function CartaoAcessoCarregando() {
  return (
    <CartaoAcesso>
      <div aria-hidden className="flex animate-pulse flex-col gap-4">
        <div className="h-11 rounded-full bg-areia" />
        <div className="h-10 w-2/3 rounded bg-areia" />
        <div className="h-12 rounded bg-areia" />
        <div className="h-12 rounded bg-areia" />
        <div className="h-14 rounded bg-areia" />
      </div>
      <span className="sr-only">Carregando…</span>
    </CartaoAcesso>
  );
}
