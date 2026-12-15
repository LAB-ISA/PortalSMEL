import type { Metadata } from "next";
import { PainelDocumentos } from "@/components/site/PainelDocumentos";
import { Icone } from "@/components/ui/Icone";
import { buscarDocumentos, exigirUsuario } from "@/lib/api/conta";
import { formatarMb, secoesDocumentos } from "@/lib/documentos";

export const metadata: Metadata = { title: "Documentos" };

export default async function PaginaDocumentos() {
  const { token } = await exigirUsuario();
  const perfil = await buscarDocumentos(token);
  const secoes = secoesDocumentos(perfil);

  return (
    <>
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-4xl font-bold text-marinho">Meus documentos</h1>
        <p className="text-tinta-2">Cada documento é enviado uma vez e vale para todas as suas inscrições.</p>
      </div>
      {/* Dicas numa faixa curta acima da lista, para a lista de documentos usar a largura toda. */}
      <div className="mb-6 flex flex-col gap-3 rounded-md border border-linha bg-white p-4 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
        <span className="font-bold text-tinta">Antes de enviar:</span>
        {[`PDF, JPG, PNG ou WEBP com até ${formatarMb(perfil.limiteBytes)}`, "Foto nítida, sem cortes e sem reflexo", "Frente e verso no mesmo arquivo"].map((t) => (
          <span key={t} className="flex items-center gap-1.5 text-tinta-2">
            <Icone nome="check" tamanho={16} className="shrink-0 text-verde-escuro" />
            {t}
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-10">
        {secoes.map((secao) => (
          <section key={secao.dependenteId ?? "titular"} aria-labelledby={secoes.length > 1 ? `docs-${secao.dependenteId ?? "titular"}` : undefined} className="flex flex-col gap-4">
            {secoes.length > 1 && (
              <h2 id={`docs-${secao.dependenteId ?? "titular"}`} className="text-2xl font-bold text-marinho">
                {secao.titulo}
              </h2>
            )}
            <PainelDocumentos documentos={secao.documentos} dependenteId={secao.dependenteId} limiteBytes={perfil.limiteBytes} />
          </section>
        ))}
        <p className="flex items-start gap-3 rounded-md border border-laranja bg-laranja-claro p-4 text-sm text-laranja-profundo">
          <Icone nome="escudo" className="mt-0.5 shrink-0" />
          Menores de idade: a autorização do responsável chega por e-mail para ele e aparece aqui quando for assinada.
        </p>
      </div>
    </>
  );
}
