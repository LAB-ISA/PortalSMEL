"use client";

import Link from "next/link";
import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { validarResultado } from "@/lib/resultados";
import type { Resultado } from "@/lib/tipos";
import { BotaoIcone, Campo, cartao } from "./campos";
import { EditorGrupo } from "./EditorGrupo";
import { EditorMataMata } from "./EditorMataMata";

export interface CategoriaResultado {
  modalidade: string;
  categoria: string;
  resultado: Resultado;
  /** Já tem resultado publicado no site. */
  publicado: boolean;
}

type Situacao = "publicado" | "sem" | "alterado" | "pronto";

const selos: Record<Situacao, { rotulo: string; classe: string }> = {
  publicado: { rotulo: "No site", classe: "bg-verde-claro text-verde-escuro" },
  sem: { rotulo: "Sem resultado", classe: "bg-nevoa text-tinta-3" },
  alterado: { rotulo: "Alterado", classe: "bg-amarelo-claro text-amarelo-profundo" },
  pronto: { rotulo: "Pronto para publicar", classe: "bg-azul-claro text-azul-escuro" },
};

/**
 * Gestão dos resultados de um evento, categoria por categoria: classificação final, grupos, jogos e mata-mata.
 * Protótipo: salvar confere tudo (validarResultado) e marca como pronto; o envio à API entra em `salvar`.
 */
export function EditorResultados({ eventoSlug, local, categorias }: { eventoSlug: string; local: string; categorias: CategoriaResultado[] }) {
  const [itens, setItens] = useState(categorias.map((c) => c.resultado));
  const [situacoes, setSituacoes] = useState<Situacao[]>(categorias.map((c) => (c.publicado ? "publicado" : "sem")));
  const [atual, setAtual] = useState(0);
  const [erros, setErros] = useState<string[]>([]);
  const [aviso, setAviso] = useState("");

  const r = itens[atual];
  const equipesDaCategoria = [...new Set((r.grupos ?? []).flatMap((g) => g.equipes).filter((e) => e.trim()))];

  function muda(novo: Resultado) {
    setItens((x) => x.map((item, i) => (i === atual ? novo : item)));
    setSituacoes((s) => s.map((item, i) => (i === atual ? "alterado" : item)));
    setAviso("");
  }

  function trocarCategoria(i: number) {
    setAtual(i);
    setErros([]);
    setAviso("");
  }

  function salvar() {
    const encontrados = validarResultado(r);
    setErros(encontrados);
    if (encontrados.length > 0) {
      setAviso("");
      return;
    }
    // Quando a API existir: enviar `r` (PUT /admin/resultados/:evento/:categoria) e só então marcar como publicado.
    setSituacoes((s) => s.map((item, i) => (i === atual ? "pronto" : item)));
    setAviso(`Resultado de ${categorias[atual].modalidade}, ${categorias[atual].categoria} conferido e pronto para publicar.`);
  }

  const classificacao = r.classificacao;
  function mudaClassificacao(nomes: string[]) {
    muda({ ...r, classificacao: nomes.map((nome, i) => ({ posicao: i + 1, nome })) });
  }
  const nomes = classificacao.map((c) => c.nome);
  function mover(i: number, delta: number) {
    const novo = [...nomes];
    [novo[i], novo[i + delta]] = [novo[i + delta], novo[i]];
    mudaClassificacao(novo);
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="flex items-start gap-3 rounded-2xl border border-amarelo bg-amarelo/15 p-4 text-sm text-tinta">
        <Icone nome="alerta" tamanho={20} className="mt-0.5 shrink-0" />
        <span>
          <strong>Protótipo.</strong> Você já pode lançar e conferir os resultados. A publicação no site é ligada quando o servidor de
          resultados estiver pronto.
        </span>
      </p>

      <div role="group" aria-label="Categoria" className="flex flex-wrap gap-2">
        {categorias.map((c, i) => (
          <button
            key={`${c.modalidade}-${c.categoria}`}
            type="button"
            aria-pressed={atual === i}
            onClick={() => trocarCategoria(i)}
            className={cx(
              "flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
              atual === i ? "bg-azul-escuro text-white" : "bg-white text-tinta-2 ring-1 ring-linha hover:ring-azul",
            )}
          >
            {c.modalidade}, {c.categoria}
            <span className={cx("rounded-full px-2 py-0.5 text-xs", selos[situacoes[i]].classe)}>{selos[situacoes[i]].rotulo}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-azul-escuro">
          {categorias[atual].modalidade}, {categorias[atual].categoria}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Link href={`/resultados/${eventoSlug}`} className={botao("secundario")}>
            Ver no site
          </Link>
          <button type="button" className={botao("principal")} onClick={salvar}>
            <Icone nome="check" tamanho={18} />
            Salvar resultado
          </button>
        </div>
      </div>

      {erros.length > 0 && (
        <div role="alert" className="rounded-2xl border border-pink-escuro bg-pink-claro p-4 text-sm text-pink-profundo">
          <p className="font-bold">Corrija antes de salvar:</p>
          <ul className="mt-2 list-disc pl-5">
            {erros.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      <p role="status" className={cx("text-sm font-semibold text-verde-escuro", !aviso && "sr-only")}>
        {aviso}
      </p>

      <section aria-labelledby="titulo-final" className={cartao}>
        <div>
          <h3 id="titulo-final" className="text-xl font-bold text-azul-escuro">
            Classificação final
          </h3>
          <p className="text-sm text-tinta-3">Do campeão para baixo. Aparece no site quando a categoria não tem jogos e na lista de campeões.</p>
        </div>
        {nomes.length === 0 && <p className="text-sm text-tinta-3">Ninguém na classificação ainda.</p>}
        <ol className="flex flex-col gap-2">
          {nomes.map((nome, i) => (
            <li key={i} className="flex items-end gap-2">
              <Campo rotulo={`${i + 1}º lugar`} className="flex-1">
                {(id) => (
                  <input id={id} className="campo" list="equipes-categoria" value={nome} onChange={(e) => mudaClassificacao(nomes.map((n, k) => (k === i ? e.target.value : n)))} />
                )}
              </Campo>
              <BotaoIcone icone="setaBaixo" girar rotulo={`Subir ${nome || `${i + 1}º lugar`}`} onClick={() => mover(i, -1)} disabled={i === 0} />
              <BotaoIcone icone="setaBaixo" rotulo={`Descer ${nome || `${i + 1}º lugar`}`} onClick={() => mover(i, 1)} disabled={i === nomes.length - 1} />
              <BotaoIcone icone="lixo" rotulo={`Remover ${nome || `${i + 1}º lugar`}`} onClick={() => mudaClassificacao(nomes.filter((_, k) => k !== i))} perigo />
            </li>
          ))}
        </ol>
        <datalist id="equipes-categoria">
          {equipesDaCategoria.map((e) => (
            <option key={e} value={e} />
          ))}
        </datalist>
        <button type="button" className={`${botao("secundario")} self-start`} onClick={() => mudaClassificacao([...nomes, ""])}>
          Adicionar colocado
        </button>
      </section>

      <section aria-labelledby="titulo-grupos" className="flex flex-col gap-4">
        <div>
          <h3 id="titulo-grupos" className="text-xl font-bold text-azul-escuro">
            Fase de grupos
          </h3>
          <p className="text-sm text-tinta-3">Para modalidades com jogos. A tabela é calculada sozinha a partir dos placares.</p>
        </div>
        {(r.grupos ?? []).map((g, i) => (
          <EditorGrupo
            key={i}
            grupo={g}
            numero={i + 1}
            local={local}
            muda={(novo) => muda({ ...r, grupos: (r.grupos ?? []).map((x, k) => (k === i ? novo : x)) })}
            remove={() => muda({ ...r, grupos: (r.grupos ?? []).filter((_, k) => k !== i) })}
          />
        ))}
        <button
          type="button"
          className={`${botao("secundario")} self-start`}
          onClick={() => muda({ ...r, grupos: [...(r.grupos ?? []), { nome: `Grupo ${String.fromCharCode(65 + (r.grupos?.length ?? 0))}`, equipes: [], classificados: 2, jogos: [] }] })}
        >
          Adicionar grupo
        </button>
      </section>

      <section aria-labelledby="titulo-mata" className="flex flex-col gap-4">
        <div>
          <h3 id="titulo-mata" className="text-xl font-bold text-azul-escuro">
            Mata-mata
          </h3>
          <p className="text-sm text-tinta-3">Semifinal, disputa de 3º lugar, final. Uma fase chamada “Final” vira o destaque no site.</p>
        </div>
        <EditorMataMata fases={r.mataMata ?? []} equipes={equipesDaCategoria} local={local} muda={(f) => muda({ ...r, mataMata: f })} />
      </section>
    </div>
  );
}
