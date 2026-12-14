import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { FormularioTrocarSenha } from "@/components/admin/FormularioTrocarSenha";
import { MarcaSecretaria } from "@/components/admin/MarcaSecretaria";
import { Icone } from "@/components/ui/Icone";
import { adminAtual } from "@/lib/api/admin";
import { urlSessaoExpirada } from "@/lib/rota-protegida";

export const metadata: Metadata = { title: "Trocar a senha · Painel da Secretaria de Esporte e Lazer" };

/**
 * Troca da senha do painel. Fica fora do layout do painel: quem está com senha provisória é mandado para cá antes de
 * ver qualquer outra tela (e a API recusa o resto até a troca).
 */
export default function PaginaTrocarSenha() {
  return (
    <Suspense fallback={<main id="conteudo" className="min-h-dvh bg-nevoa" aria-busy="true" />}>
      <ConteudoTrocarSenha />
    </Suspense>
  );
}

async function ConteudoTrocarSenha() {
  await connection();
  const admin = await adminAtual();
  if (!admin) redirect(urlSessaoExpirada("admin", "/admin/trocar-senha"));
  // A senha do admin geral é a do .env do servidor: esta tela é só para gestor.
  if (admin.role === "ADMIN") redirect("/admin");
  const obrigatoria = Boolean(admin.deveTrocarSenha);
  return (
    <main id="conteudo" className="flex min-h-dvh items-start justify-center bg-nevoa px-4 py-10 sm:items-center">
      <div className="flex w-full max-w-md flex-col gap-6">
        <div className="self-start rounded-xl bg-white px-4 py-3">
          <MarcaSecretaria complemento="Painel administrativo" />
        </div>
        <section aria-labelledby="titulo-senha" className="cartao flex flex-col gap-5 p-6">
          <div className="flex flex-col gap-1">
            <h1 id="titulo-senha" className="text-3xl font-bold text-marinho">
              {obrigatoria ? "Crie a sua senha" : "Trocar a senha"}
            </h1>
            <p className="text-sm text-tinta-2">
              {obrigatoria
                ? `Olá, ${admin.nome.split(" ")[0]}. A senha que você recebeu é provisória: escolha uma só sua para usar o painel.`
                : "Depois de trocar, as outras sessões abertas com a senha antiga são encerradas."}
            </p>
          </div>
          <FormularioTrocarSenha />
        </section>
        {!obrigatoria && (
          <Link href="/admin" className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-bold text-azul hover:underline">
            <Icone nome="seta" tamanho={16} className="rotate-180" /> Voltar ao painel
          </Link>
        )}
      </div>
    </main>
  );
}
