import { notFound } from "next/navigation";
import { cache } from "react";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarEventoAdmin } from "@/lib/api/painel";
import { baseEvento } from "@/lib/admin";

/** Uma busca por pedido, mesmo com o layout e a página pedindo o mesmo evento. */
const eventoDoPainel = cache(async (slug: string) => {
  const { token } = await exigirAdmin();
  return { evento: await buscarEventoAdmin(token, slug), token };
});

/** Evento da rota /admin/eventos/[evento]/… (404 se não existir), o endereço da área dele e o token do painel. */
export async function eventoDaRota(params: Promise<{ evento: string }>) {
  const { evento: slug } = await params;
  const { evento, token } = await eventoDoPainel(slug);
  if (!evento) notFound();
  return { evento, token, base: baseEvento(evento.slug), nome: `${evento.nome} ${evento.edicao}` };
}
