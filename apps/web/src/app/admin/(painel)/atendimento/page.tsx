import { BUSCA_ATENDIMENTO_MIN } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { CartaoAtendimento } from "@/components/admin/CartaoAtendimento";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarPessoasAtendimento } from "@/lib/api/painel";
import { lerBuscaAtendimento } from "@/lib/atendimento";
import { botao } from "@/lib/estilos";

export const metadata: Metadata = { title: "Atendimento" };

/** Atendimento a quem liga ou vai à Secretaria: achar a conta e resolver. Só a administração geral (a API também recusa). */
export default async function PaginaAtendimento({ searchParams }: PageProps<"/admin/atendimento">) {
  const { admin, token } = await exigirAdmin();
  if (admin.role !== "ADMIN") redirect("/admin");
  const { busca, buscar } = lerBuscaAtendimento(await searchParams);
  const pessoas = buscar ? await buscarPessoasAtendimento(token, busca) : [];

  return (
    <>
      <CabecalhoAdmin
        titulo="Atendimento"
        descricao="Para quem procura a Secretaria: ache a conta pelo nome, CPF ou e-mail e reenvie a confirmação do e-mail, desbloqueie o login ou exclua a conta a pedido da pessoa. Tudo fica no histórico."
      />

      <form method="get" role="search" className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor="a-busca" className="text-xs font-semibold text-tinta-3">
            Nome, CPF ou e-mail
          </label>
          <input
            id="a-busca"
            name="busca"
            type="search"
            minLength={BUSCA_ATENDIMENTO_MIN}
            maxLength={150}
            defaultValue={busca}
            autoComplete="off"
            className="campo min-h-11 py-2 text-sm"
          />
        </div>
        <button type="submit" className={botao("principal", "sm")}>
          Procurar
        </button>
      </form>

      {!buscar ? (
        <SemDados
          titulo="Procure uma pessoa"
          texto={`Digite pelo menos ${BUSCA_ATENDIMENTO_MIN} letras do nome, números do CPF ou parte do e-mail. Confira com a pessoa a data de nascimento antes de mexer na conta.`}
        />
      ) : pessoas.length === 0 ? (
        <SemDados titulo="Nenhuma conta encontrada" texto="Confira a grafia ou tente pelo CPF. Contas excluídas não aparecem." />
      ) : (
        <section aria-labelledby="titulo-resultado" className="flex flex-col gap-3">
          <h2 id="titulo-resultado" className="text-lg font-bold">
            {pessoas.length === 1 ? "1 conta" : `${pessoas.length} contas`}
            {pessoas.length === 20 && <span className="text-sm font-normal text-tinta-2"> (as 20 primeiras; refine a busca)</span>}
          </h2>
          <ul className="flex flex-col gap-3">
            {pessoas.map((p) => (
              <CartaoAtendimento key={p.id} pessoa={p} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
