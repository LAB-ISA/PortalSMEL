import type { Metadata } from "next";
import { PainelDocumentos } from "@/components/site/PainelDocumentos";
import { Icone } from "@/components/ui/Icone";
import { meusDocumentos, minhasInscricoes, nomeProva } from "@/lib/dados";

export const metadata: Metadata = { title: "Documentos" };

export default function PaginaDocumentos() {
  const provas = Object.fromEntries(minhasInscricoes.map((i) => [i.id, nomeProva(i.modalidadeSlug, i.categoriaId)]));

  return (
    <>
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-4xl font-bold text-marinho">Meus documentos</h1>
        <p className="text-tinta-2">Cada documento é enviado uma vez e vale para todas as suas inscrições.</p>
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
        <PainelDocumentos documentos={meusDocumentos} provas={provas} />

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <div className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-5">
            <h2 className="text-lg font-bold">Antes de enviar</h2>
            <ul className="flex flex-col gap-2.5 text-sm">
              {[
                "PDF, JPG ou PNG com até 10 MB.",
                "Foto nítida, sem cortes e sem reflexo.",
                "Frente e verso no mesmo arquivo.",
                "Atestado com assinatura, carimbo e CRM do médico, emitido há menos de 6 meses.",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <Icone nome="check" tamanho={18} className="mt-0.5 shrink-0 text-verde-escuro" />
                  {t}
                </li>
              ))}
            </ul>
            <a href="#" className="inline-flex min-h-11 items-center gap-2 font-bold text-azul hover:underline">
              <Icone nome="baixar" tamanho={18} /> Baixar modelo do termo
            </a>
          </div>
          <div className="flex items-start gap-3 rounded-md border border-laranja bg-laranja-claro p-5 text-sm text-laranja-profundo">
            <Icone nome="escudo" className="mt-0.5 shrink-0" />
            <p>Menores de idade: a autorização do responsável chega por e-mail para ele e aparece aqui quando for assinada.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
