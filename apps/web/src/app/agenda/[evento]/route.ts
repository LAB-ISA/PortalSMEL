import { buscarEventoPorSlug } from "@/lib/api/conteudo";
import { origemDoSite } from "@/lib/api/origem";
import { gerarIcsVarias } from "@/lib/agenda";
import { provaParaAgenda } from "@/lib/agenda-prova";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Arquivo .ics do evento inteiro: um compromisso por prova com data, para o "Adicionar ao calendário" do Calendário. */
export async function GET(_pedido: Request, { params }: RouteContext<"/agenda/[evento]">) {
  const { evento: eventoSlug } = await params;
  if (!SLUG.test(eventoSlug)) return new Response("Não encontrado", { status: 404 });
  const evento = await buscarEventoPorSlug(eventoSlug);
  const provas = evento?.modalidades.filter((m) => m.dataISO) ?? [];
  if (!evento || provas.length === 0) return new Response("Não encontrado", { status: 404 });
  const origem = await origemDoSite();
  const ics = gerarIcsVarias(provas.map((m) => provaParaAgenda(evento, m, origem)));
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${eventoSlug}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
