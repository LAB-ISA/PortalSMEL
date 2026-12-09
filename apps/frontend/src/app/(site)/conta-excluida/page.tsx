import type { Metadata } from "next";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { botao } from "@/lib/estilos";

export const metadata: Metadata = { title: "Conta excluída", robots: { index: false } };

/** Para onde vai quem acabou de excluir a conta. */
export default function PaginaContaExcluida() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-4 px-4 py-16 sm:px-6">
      <span className="flex items-center gap-2 text-verde-escuro">
        <Icone nome="check" tamanho={22} />
        <span className="font-bold">Pedido concluído</span>
      </span>
      <h1 className="text-4xl font-bold text-marinho">Sua conta foi excluída</h1>
      <p className="text-tinta-2">
        Suas inscrições e matrículas ativas foram canceladas, seus documentos foram apagados e seus dados pessoais foram removidos. Enviamos uma
        confirmação para o seu e-mail.
      </p>
      <p className="text-tinta-2">Você pode criar uma conta nova quando quiser.</p>
      <Link href="/" className={botao("principal")}>
        Voltar ao início
      </Link>
    </div>
  );
}
