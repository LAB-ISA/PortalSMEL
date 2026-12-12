import { sairDeTodos } from "@/app/(site)/minha-conta/acoes";
import { Icone } from "@/components/ui/Icone";
import { botao } from "@/lib/estilos";

/** Encerra a conta em todos os aparelhos (por exemplo, um celular perdido ou um computador público que ficou logado). */
export function SairDeTodos() {
  return (
    <section aria-labelledby="sair-de-todos" className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-5 sm:p-6">
      <h2 id="sair-de-todos" className="text-lg font-bold text-marinho">
        Sair de todos os aparelhos
      </h2>
      <p className="text-sm text-tinta-2">
        Esqueceu a conta aberta num computador ou perdeu o celular? Encerre o acesso em todos os aparelhos, inclusive
        neste. Depois é só entrar de novo com seu e-mail e senha.
      </p>
      <form action={sairDeTodos}>
        <button type="submit" className={botao("secundario")}>
          <Icone nome="sair" tamanho={18} /> Sair de todos os aparelhos
        </button>
      </form>
    </section>
  );
}
