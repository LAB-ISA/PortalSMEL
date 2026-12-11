import type { Metadata } from "next";
import Link from "next/link";
import { AnaliseDocumentos } from "@/components/admin/AnaliseDocumentos";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { exigirAdmin } from "@/lib/api/admin";
import { listarEventosAdmin } from "@/lib/api/painel";
import { listarDocumentosParaAnalise } from "@/lib/api/painel-festival";
import { botao } from "@/lib/estilos";
import { ordenarEventos } from "@/lib/portal";

export const metadata: Metadata = { title: "Documentos do portal" };

/**
 * Mesa avaliadora global: reúne documentos de perfil, dependentes, menores autorizados,
 * inscrições em eventos e matrículas em turmas de projetos. O filtro por evento e modalidade vai no endereço
 * (?evento=…&modalidade=…), para o link poder ser guardado ou mandado para outra pessoa da equipe.
 */
export default async function PaginaDocumentosPortal({ searchParams }: PageProps<"/admin/documentos">) {
  const [{ token }, filtros] = await Promise.all([exigirAdmin(), searchParams]);
  const eventos = ordenarEventos(await listarEventosAdmin(token));

  // Valores fora das opções (endereço editado à mão) caem para "todos" em vez de virar erro.
  const evento = eventos.find((e) => e.slug === filtros.evento);
  const modalidade = evento?.modalidades.find((m) => m.slug === filtros.modalidade);
  const documentos = await listarDocumentosParaAnalise(token, evento?.slug, modalidade?.slug);

  return (
    <>
      <CabecalhoAdmin
        titulo="Documentos"
        descricao="Todos os arquivos enviados no portal (perfil, eventos e matrículas em projetos). Aprovar ou recusar atualiza todas as inscrições e matrículas ligadas ao documento."
      />

      <form method="GET" className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="f-evento" className="text-xs font-semibold text-tinta-3">
            Evento
          </label>
          <select id="f-evento" name="evento" defaultValue={evento?.slug ?? ""} className="campo min-h-11 py-2 text-sm">
            <option value="">Todos (inclui perfil e projetos)</option>
            {eventos.map((e) => (
              <option key={e.slug} value={e.slug}>
                {e.nome} {e.edicao}
              </option>
            ))}
          </select>
        </div>
        {/* As modalidades aparecem depois de filtrar por um evento (o formulário funciona sem JavaScript). */}
        {evento && (
          <div className="flex flex-col gap-1">
            <label htmlFor="f-modalidade" className="text-xs font-semibold text-tinta-3">
              Modalidade
            </label>
            <select id="f-modalidade" name="modalidade" defaultValue={modalidade?.slug ?? ""} className="campo min-h-11 py-2 text-sm">
              <option value="">Todas</option>
              {evento.modalidades.map((m) => (
                <option key={m.slug} value={m.slug}>
                  {m.nome}
                </option>
              ))}
            </select>
          </div>
        )}
        <button type="submit" className={botao("secundario", "sm")}>
          Filtrar
        </button>
        {evento && (
          <Link href="/admin/documentos" className={botao("fantasma", "sm")}>
            Limpar filtro
          </Link>
        )}
      </form>

      {documentos.length ? (
        // A chave muda com o filtro: a mesa recomeça com a lista nova em vez de guardar a seleção da anterior.
        <AnaliseDocumentos key={`${evento?.slug ?? ""}/${modalidade?.slug ?? ""}`} documentos={documentos} />
      ) : (
        <SemDados
          titulo={evento ? "Nenhum documento neste filtro" : "Nenhum documento para analisar"}
          texto={
            evento
              ? "Não há documentos de inscrições ativas para o evento e a modalidade escolhidos."
              : "Os documentos enviados pelos participantes em eventos, projetos ou no perfil aparecem aqui."
          }
        />
      )}
    </>
  );
}
