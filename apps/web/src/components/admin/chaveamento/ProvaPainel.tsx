"use client";

import {
  ehFinal,
  FORA_DA_PROVA,
  formatarTempo,
  lerTempo,
  MODELOS_PROVA,
  NOTA_MAXIMA,
  ROTULO_ESTADO_BATERIA,
  ROTULO_FORA,
  ROTULO_TIPO_PROVA,
  rotuloDaBateria,
  tabelaDaBateria,
  textoDaProva,
  TIPOS_PROVA,
  validarRegrasProva,
  type Bateria,
  type ChaveamentoAdmin,
  type ForaDaProva,
  type Marca,
  type Prova,
  type RegrasProva,
  type TipoProva,
} from "@festival-de-verao/shared-types";
import Link from "next/link";
import { useState } from "react";
import { montarProvaChave, salvarBateriaChave, type MarcaEnviada, type ResultadoAcaoChave } from "@/app/admin/(painel)/acoes-chaveamento";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";

type Executar = (acao: () => Promise<ResultadoAcaoChave>) => void;

/** Sorteio das baterias e o lançamento dos resultados de uma prova por tempo ou com notas. */
export function ProvaPainel({
  c,
  nomes,
  ocupado,
  executar,
  resultados,
  ehAdmin,
}: {
  c: ChaveamentoAdmin;
  nomes: Record<string, string>;
  ocupado: boolean;
  executar: Executar;
  resultados: string;
  ehAdmin: boolean;
}) {
  const [regras, setRegras] = useState<RegrasProva>(c.prova?.regras ?? MODELOS_PROVA.tempo);
  const erros = validarRegrasProva(regras);
  const noSorteio = c.participantes.filter((p) => p.situacao === "NO_SORTEIO").length;
  const prova = c.prova;

  const numero = (campo: "porBateria" | "avancam" | "ondas" | "casas", rotulo: string, min: number, max: number) => (
    <label className="flex flex-col gap-1.5">
      <span className="rotulo">{rotulo}</span>
      <input type="number" min={min} max={max} className="campo" value={regras[campo]} onChange={(e) => setRegras({ ...regras, [campo]: Number(e.target.value) })} />
    </label>
  );

  function sortear() {
    if (prova && !window.confirm("Sortear as baterias de novo? As atuais serão descartadas.")) return;
    executar(() => montarProvaChave(c.categoriaId, regras));
  }

  return (
    <>
      <section aria-labelledby="titulo-prova" className="cartao flex flex-col gap-3 p-4 sm:p-5">
        <h2 id="titulo-prova" className="text-lg font-bold text-marinho">
          Baterias
        </h2>
        {c.travado && prova ? (
          <p className="text-sm text-tinta-2">{textoDaProva(prova.regras)}. A disputa já começou: as baterias não mudam mais.</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="flex flex-col gap-1.5">
                <span className="rotulo">Tipo de prova</span>
                <select className="campo" value={regras.tipo} onChange={(e) => setRegras(MODELOS_PROVA[e.target.value as TipoProva])}>
                  {TIPOS_PROVA.map((t) => (
                    <option key={t} value={t}>
                      {ROTULO_TIPO_PROVA[t]}
                    </option>
                  ))}
                </select>
              </label>
              {numero("porBateria", "Atletas por bateria", 2, 40)}
              {numero("avancam", "Passam de cada bateria", 0, 20)}
              {regras.tipo === "notas" ? numero("ondas", "Melhores ondas", 1, 10) : numero("casas", "Casas do tempo", 0, 3)}
            </div>
            <p className="text-sm text-tinta-2">
              {textoDaProva(regras)}. {noSorteio} {noSorteio === 1 ? "participante" : "participantes"} no sorteio. Confira com o regulamento antes de começar.
            </p>
            {erros.map((e) => (
              <p key={e} className="text-sm text-pink-profundo">
                {e}
              </p>
            ))}
            <button type="button" className={cx(botao(prova ? "secundario" : "chamada"), "self-start")} disabled={ocupado || erros.length > 0 || noSorteio < 2} onClick={sortear}>
              <Icone nome="chave" tamanho={18} /> {prova ? "Sortear de novo" : "Sortear as baterias"}
            </button>
          </>
        )}
      </section>

      {prova &&
        prova.fases.map((fase, f) => (
          <section key={f} className="flex flex-col gap-3" aria-label={ehFinal(prova, f) ? "Final" : `${f + 1}ª fase`}>
            <h2 className="text-xl font-bold text-marinho">{ehFinal(prova, f) ? "Final" : `${f + 1}ª fase`}</h2>
            <div className="grid items-start gap-3 lg:grid-cols-2">
              {fase.map((b, i) => (
                <CartaoBateria
                  // A versão na chave do componente: o que outra pessoa salvou remonta os campos.
                  key={`${b.id}-${b.versao}`}
                  prova={prova}
                  bateria={b}
                  titulo={rotuloDaBateria(prova, f, i + 1)}
                  nomes={nomes}
                  ocupado={ocupado}
                  // A fase seguinte já começou, ou a bateria acabou e quem está aqui não é a Administração.
                  travada={prova.fases.slice(f + 1).some((x) => x.some((y) => y.estado !== "programada")) || (b.estado === "finalizada" && !ehAdmin)}
                  salvar={(marcas, finalizar) => executar(() => salvarBateriaChave(c.categoriaId, b.id, { versao: b.versao, finalizar, marcas }))}
                />
              ))}
            </div>
          </section>
        ))}
      {prova && (
        <p className="text-sm text-tinta-2">
          Quando a final termina, a classificação vai sozinha para os{" "}
          <Link href={resultados} className="font-semibold text-azul hover:underline">
            resultados
          </Link>{" "}
          da categoria, que você publica por lá.
        </p>
      )}
    </>
  );
}

interface Campo {
  tempo: string;
  ondas: string;
  fora: ForaDaProva | "";
}

const campoDaMarca = (m: Marca | undefined): Campo => ({
  tempo: m?.tempo ? formatarTempo(m.tempo, 3).replace(/,?0+$/, "") : "",
  ondas: (m?.ondas ?? []).map((n) => String(n).replace(".", ",")).join(" "),
  fora: m?.fora ?? "",
});

/** "7,5 8 6,25" (separadas por espaço ou ponto e vírgula). Null se alguma não for uma nota. */
function lerOndas(texto: string): number[] | null {
  const partes = texto.split(/[;\s]+/).filter(Boolean);
  const notas = partes.map((x) => (/^\d{1,2}([.,]\d{1,2})?$/.test(x) ? Number(x.replace(",", ".")) : NaN));
  return notas.every((n) => n >= 0 && n <= NOTA_MAXIMA) ? notas : null;
}

function CartaoBateria({
  prova,
  bateria,
  titulo,
  nomes,
  ocupado,
  travada,
  salvar,
}: {
  prova: Prova;
  bateria: Bateria;
  titulo: string;
  nomes: Record<string, string>;
  ocupado: boolean;
  travada: boolean;
  salvar: (marcas: MarcaEnviada[], finalizar: boolean) => void;
}) {
  const tipo = prova.regras.tipo;
  const [campos, setCampos] = useState<Record<string, Campo>>(() => Object.fromEntries(bateria.participantes.map((id) => [id, campoDaMarca(bateria.marcas[id])])));
  const tabela = tabelaDaBateria(prova, bateria, nomes);

  const lidos = bateria.participantes.map((id) => {
    const c = campos[id];
    if (c.fora) return { id, marca: { participanteId: id, fora: c.fora } as MarcaEnviada, ruim: false, vazio: false };
    if (tipo === "tempo") {
      const tempo = c.tempo.trim() ? lerTempo(c.tempo) : null;
      return { id, marca: { participanteId: id, ...(tempo ? { tempo } : {}) } as MarcaEnviada, ruim: !!c.tempo.trim() && !tempo, vazio: !tempo };
    }
    const ondas = lerOndas(c.ondas);
    return { id, marca: { participanteId: id, ...(ondas?.length ? { ondas } : {}) } as MarcaEnviada, ruim: ondas === null, vazio: !ondas?.length };
  });
  const temErro = lidos.some((x) => x.ruim);
  const completo = !temErro && lidos.every((x) => !x.vazio);

  function enviar(finalizar: boolean) {
    if (finalizar && !window.confirm(`Finalizar ${titulo}?`)) return;
    salvar(
      lidos.map((x) => x.marca),
      finalizar,
    );
  }
  const mudar = (id: string, parte: Partial<Campo>) => setCampos((atual) => ({ ...atual, [id]: { ...atual[id], ...parte } }));

  return (
    <form
      aria-label={titulo}
      className={cx("cartao flex flex-col gap-3 p-4", bateria.estado === "em_andamento" && "ring-2 ring-verde-escuro")}
      onSubmit={(e) => {
        e.preventDefault();
        if (!temErro) enviar(false);
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-marinho">{titulo}</h3>
        <span className={cx("rounded-full px-3 py-1 text-xs font-bold", bateria.estado === "finalizada" ? "bg-azul-claro text-azul-escuro" : bateria.estado === "em_andamento" ? "bg-verde-claro text-verde-escuro" : "bg-nevoa text-tinta-2")}>
          {ROTULO_ESTADO_BATERIA[bateria.estado]}
        </span>
      </div>
      <ol className="flex flex-col divide-y divide-linha">
        {tabela.map((l) => {
          const campo = campos[l.participanteId];
          const ruim = lidos.find((x) => x.id === l.participanteId)!.ruim;
          return (
            <li key={l.participanteId} className="flex flex-col gap-1.5 py-2">
              <span className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate font-bold text-marinho">
                  {l.posicao ? `${l.posicao}º ` : ""}
                  {l.nome}
                  {l.avanca && <span className="ml-2 text-xs font-bold text-verde-escuro">passa</span>}
                </span>
                <span className="shrink-0 font-bold tabular-nums">{l.marca}</span>
              </span>
              {!travada && (
                <span className="flex gap-2">
                  <input
                    aria-label={`${tipo === "tempo" ? "Tempo" : "Notas"} de ${l.nome}`}
                    className={cx("campo min-w-0 flex-1", ruim && "border-pink-escuro")}
                    inputMode={tipo === "tempo" ? "decimal" : "text"}
                    placeholder={tipo === "tempo" ? "1:23,45" : "Notas das ondas: 6,5 7 8,25"}
                    value={tipo === "tempo" ? campo.tempo : campo.ondas}
                    disabled={!!campo.fora}
                    onChange={(e) => mudar(l.participanteId, tipo === "tempo" ? { tempo: e.target.value } : { ondas: e.target.value })}
                  />
                  <select
                    aria-label={`Situação de ${l.nome}`}
                    className="campo w-32 shrink-0"
                    value={campo.fora}
                    onChange={(e) => mudar(l.participanteId, { fora: e.target.value as ForaDaProva | "" })}
                  >
                    <option value="">Competiu</option>
                    {FORA_DA_PROVA.map((f) => (
                      <option key={f} value={f}>
                        {ROTULO_FORA[f]}
                      </option>
                    ))}
                  </select>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {temErro && <p className="text-sm text-pink-profundo">{tipo === "tempo" ? "Escreva o tempo como 83,45 ou 1:23,45." : `As notas vão de 0 a ${NOTA_MAXIMA}, separadas por espaço.`}</p>}
      {!travada && (
        <div className="flex flex-wrap gap-2">
          {bateria.estado !== "finalizada" && (
            <button type="submit" className={botao("secundario")} disabled={ocupado || temErro}>
              Salvar parcial
            </button>
          )}
          <button type="button" className={botao("principal")} disabled={ocupado || !completo} onClick={() => enviar(true)}>
            <Icone nome="check" tamanho={18} /> {bateria.estado === "finalizada" ? "Salvar correção" : "Finalizar bateria"}
          </button>
        </div>
      )}
    </form>
  );
}
