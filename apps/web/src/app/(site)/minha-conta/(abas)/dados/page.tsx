import type { Metadata } from "next";
import { ExcluirConta } from "@/components/site/conta/ExcluirConta";
import { FormularioDados } from "@/components/site/conta/FormularioDados";
import { SairDeTodos } from "@/components/site/conta/SairDeTodos";
import { exigirUsuario } from "@/lib/api/conta";
import { formatarDataIso, formatarTelefone } from "@/lib/conta";

export const metadata: Metadata = { title: "Meus dados" };

export default async function PaginaMeusDados() {
  const { perfil } = await exigirUsuario();
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-4xl font-bold text-marinho">Meus dados</h1>
        <p className="text-tinta-2">Mantenha seu contato em dia: é por ele que a organização avisa sobre suas inscrições.</p>
      </div>
      <FormularioDados
        inicial={{ nome: perfil.nomeCompleto, telefone: perfil.telefone ? formatarTelefone(perfil.telefone) : "", cidade: perfil.cidade ?? "", bairro: perfil.bairro ?? "", genero: perfil.genero ?? "" }}
        email={perfil.email}
        cpf={perfil.cpf}
        nascimento={formatarDataIso(perfil.dataNascimento)}
      />
      <SairDeTodos />
      <ExcluirConta />
    </div>
  );
}
