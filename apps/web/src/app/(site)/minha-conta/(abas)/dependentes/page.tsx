import type { Metadata } from "next";
import { GestaoDependentes } from "@/components/site/conta/GestaoDependentes";
import { buscarDependentes, exigirUsuario } from "@/lib/api/conta";

export const metadata: Metadata = { title: "Dependentes" };

export default async function PaginaDependentes() {
  const { token } = await exigirUsuario();
  const dependentes = await buscarDependentes(token);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-4xl font-bold text-marinho">Dependentes</h1>
        <p className="text-tinta-2">Pessoas por quem você responde nas inscrições e matrículas.</p>
      </div>
      <GestaoDependentes dependentes={dependentes} />
    </div>
  );
}
