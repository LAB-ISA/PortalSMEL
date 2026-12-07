import { notFound } from "next/navigation";
import { baseEvento } from "@/lib/admin";
import { eventos } from "@/lib/dados";
import { buscarEvento } from "@/lib/portal";

/** Todos os eventos, para gerar as páginas da área de cada um. */
export function paramsEventos() {
  return eventos.map((e) => ({ evento: e.slug }));
}

/** Evento da rota /admin/eventos/[evento]/… (404 se não existir) e o endereço da área dele. */
export async function eventoDaRota(params: Promise<{ evento: string }>) {
  const { evento: slug } = await params;
  const evento = buscarEvento(eventos, slug);
  if (!evento) notFound();
  return { evento, base: baseEvento(evento.slug), nome: `${evento.nome} ${evento.edicao}` };
}
