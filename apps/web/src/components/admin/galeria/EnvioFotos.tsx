"use client";

import { useRef, useState } from "react";
import { LIMITE_LEGENDA_FOTO } from "@festival-de-verao/shared-types";
import { Icone } from "@/components/ui/Icone";
import { concluirEnvioGaleria, enviarFotoGaleria } from "@/app/admin/(painel)/acoes-galeria";
import { problemaDaFoto, resumoEnvio, textoProgresso, type ResultadoEnvio } from "@/lib/envio-galeria";
import { botao, cx } from "@/lib/estilos";
import { reduzirFoto } from "@/lib/reduzir-foto";

/**
 * Envio de várias fotos de uma vez: o navegador reduz cada uma e manda uma por vez (cabe no limite da Server Action).
 * Uma falha não para as outras; o resumo no fim diz qual não foi e por quê.
 */
export function EnvioFotos({ eventoId, modalidades, podeGeral }: {
  eventoId: string;
  modalidades: { id: string; nome: string }[];
  /** Só a administração geral envia foto geral do evento (sem modalidade). */
  podeGeral: boolean;
}) {
  const arquivos = useRef<HTMLInputElement>(null);
  const [progresso, setProgresso] = useState<string | null>(null);
  const [resumo, setResumo] = useState<{ texto: string; falhou: boolean } | null>(null);
  const enviando = progresso !== null;

  async function enviar(form: FormData) {
    const fotos = form.getAll("arquivos").filter((f): f is File => f instanceof File && f.size > 0);
    if (fotos.length === 0) {
      setResumo({ texto: "Escolha pelo menos uma foto.", falhou: true });
      return;
    }
    setResumo(null);
    const resultados: ResultadoEnvio[] = [];
    for (const [i, foto] of fotos.entries()) {
      setProgresso(textoProgresso(i + 1, fotos.length));
      const dados = new FormData();
      dados.set("eventoId", eventoId);
      dados.set("modalidadeId", String(form.get("modalidadeId") ?? ""));
      dados.set("legenda", String(form.get("legenda") ?? ""));
      const reduzida = await reduzirFoto(foto);
      const problema = problemaDaFoto(reduzida);
      if (problema) {
        resultados.push({ nome: foto.name, erro: problema });
        continue;
      }
      dados.set("arquivo", reduzida);
      const r = await enviarFotoGaleria(dados).catch(() => ({ erro: "Falha de conexão." }));
      resultados.push({ nome: foto.name, ...r });
    }
    if (arquivos.current) arquivos.current.value = "";
    await concluirEnvioGaleria();
    setProgresso(null);
    setResumo({ texto: resumoEnvio(resultados), falhou: resultados.some((r) => "erro" in r) });
  }

  return (
    <form action={enviar} className="cartao flex flex-col gap-4 p-5">
      <h2 className="text-xl font-bold text-marinho">Enviar fotos</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="galeria-modalidade" className="rotulo">
            Modalidade
          </label>
          <select id="galeria-modalidade" name="modalidadeId" className="campo" defaultValue={podeGeral ? "" : modalidades[0]?.id}>
            {podeGeral && <option value="">Geral (o evento todo)</option>}
            {modalidades.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="galeria-legenda" className="rotulo">
            Legenda <span className="font-normal text-tinta-3">(opcional, vale para todas do lote)</span>
          </label>
          <input id="galeria-legenda" name="legenda" maxLength={LIMITE_LEGENDA_FOTO} className="campo" placeholder="Ex.: Final do surf open" />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="galeria-arquivos" className="rotulo">
          Fotos
        </label>
        <input
          ref={arquivos}
          id="galeria-arquivos"
          name="arquivos"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="campo"
          aria-describedby="galeria-arquivos-ajuda"
        />
        <p id="galeria-arquivos-ajuda" className="text-sm text-tinta-3">
          JPG, PNG ou WebP. O site reduz cada foto antes de enviar. Até 200 fotos por evento; a cobertura completa vai no
          álbum.
        </p>
      </div>
      <button type="submit" disabled={enviando} className={cx(botao("principal"), "self-start")}>
        <Icone nome="upload" tamanho={18} />
        {enviando ? "Enviando…" : "Enviar fotos"}
      </button>
      <p role="status" aria-live="polite" className={cx("text-sm font-semibold", resumo?.falhou ? "text-pink-profundo" : "text-verde-escuro")}>
        {progresso ?? resumo?.texto ?? ""}
      </p>
    </form>
  );
}
