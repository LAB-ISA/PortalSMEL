import { buscarEventoPorSlug } from "@/lib/api/conteudo";
import { origemDoSite } from "@/lib/api/origem";
import { gerarIcs } from "@/lib/agenda";
import { provaParaAgenda } from "@/lib/agenda-prova";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Arquivo .ics da prova (Apple, Outlook, Android): "Adicionar ao calendário". */
export async function GET(_pedido: Request, { params }: RouteContext<"/agenda/[evento]/[modalidade]">) {
  const { evento: eventoSlug, modalidade: modalidadeSlug } = await params;
  if (!SLUG.test(eventoSlug) || !SLUG.test(modalidadeSlug)) return new Response("Não encontrado", { status: 404 });
  const evento = await buscarEventoPorSlug(eventoSlug);
  const modalidade = evento?.modalidades.find((m) => m.slug === modalidadeSlug);
  if (!evento || !modalidade?.dataISO) return new Response("Não encontrado", { status: 404 });
  const ics = gerarIcs(provaParaAgenda(evento, modalidade, await origemDoSite()));
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${modalidadeSlug}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
