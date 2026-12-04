import type { Metadata } from "next";
import { FormularioDados } from "@/components/site/conta/FormularioDados";
import { participante } from "@/lib/dados";

export const metadata: Metadata = { title: "Meus dados" };

export default function PaginaMeusDados() {
  const { nome, email, telefone, cidade, cpf, nascimento } = participante;
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-4xl font-bold text-marinho">Meus dados</h1>
        <p className="text-tinta-2">Mantenha seu contato em dia: é por ele que a organização avisa sobre suas inscrições.</p>
      </div>
      <FormularioDados inicial={{ nome, email, telefone, cidade }} cpf={cpf} nascimento={nascimento} />
    </div>
  );
}
