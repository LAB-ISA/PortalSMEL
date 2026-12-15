"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { Icone } from "@/components/ui/Icone";
import { botao, corOnda, cx } from "@/lib/estilos";
import { validarResultado } from "@/lib/resultados";
import type { Modalidade, Resultado } from "@/lib/tipos";
import { marcaDoNome } from "@/lib/resultado-envio";
import { salvarResultado } from "@/app/admin/(painel)/acoes-conteudo";
import { BotaoIcone, Campo, cartao } from "./campos";
import { EditorGrupo } from "./EditorGrupo";
import { EditorMataMata } from "./EditorMataMata";

export type ModalidadeResultado = Pick<Modalidade, "slug" | "nome" | "cor" | "icone" | "pictograma" | "formato">;

export interface CategoriaResultado {
  modalidade: ModalidadeResultado;
  categoriaId: string;
  categoria: string;
  resultado: Resultado;
  /** O que já está salvo: publicado no site, salvo fora do site ou ainda sem resultado. */
  situacao: "publicado" | "rascunho" | "sem";
}

type Situacao = "publicado" | "sem" | "alterado" | "rascunho";

const selos: Record<Situacao, { rotulo: string; curto: string; classe: string }> = {
  publicado: { rotulo: "No site", curto: "No site", classe: "bg-verde-claro text-verde-escuro" },
  sem: { rotulo: "Sem resultado", curto: "Falta", classe: "bg-nevoa text-tinta-3" },
  alterado: { rotulo: "Alterado, falta salvar", curto: "Alterado", classe: "bg-amarelo-claro text-amarelo-profundo" },
  rascunho: { rotulo: "Salvo, fora do site", curto: "Salvo", classe: "bg-azul-claro text-azul-escuro" },
};

const unidade: Record<Modalidade["formato"], string> = { individual: "atleta", dupla: "dupla", equipe: "equipe" };

function circulo(cor: Modalidade["cor"]) {
  return cx(corOnda[cor].faixa, cor === "roxo" ? "text-white" : "text-tinta");
}

/**
 * Gestão dos resultados de um evento em dois passos: a modalidade (lista à esquerda, ou seletor no celular)
 * e a categoria (abas da modalidade). Depois vêm a classificação final e, quando a modalidade tem jogos, grupos e mata-mata.
 * Salvar confere tudo (validarResultado, a mesma regra da API) e envia; publicar põe o resultado no site.
 */
export function EditorResultados({ eventoSlug, local, categorias }: { eventoSlug: string; local: string; categorias: CategoriaResultado[] }) {
  const [itens, setItens] = useState(categorias.map((c) => c.resultado));
  const [situacoes, setSituacoes] = useState<Situacao[]>(categorias.map((c) => c.situacao));
  const [enviando, iniciar] = useTransition();
  const [atual, setAtual] = useState(0);
  const [erros, setErros] = useState<string[]>([]);
  const [aviso, setAviso] = useState("");
  const [soFalta, setSoFalta] = useState(false);
  const [abrirJogos, setAbrirJogos] = useState(false);

  const r = itens[atual];
  const cat = categorias[atual];
  const m = cat.modalidade;
  const equipesDaCategoria = [...new Set((r.grupos ?? []).flatMap((g) => g.equipes).filter((e) => e.trim()))];
  // Sugestões da classificação final: os inscritos confirmados (ligam ao histórico do atleta) e as equipes dos grupos.
  const sugestoesClassificacao = [...new Set([...(r.inscritos ?? []), ...equipesDaCategoria])];

  const falta = (i: number) => situacoes[i] === "sem";
  const feitas = situacoes.filter((s) => s !== "sem").length;
  const indices = categorias.map((_, i) => i);
  const modalidades = [...new Map(categorias.map((c) => [c.modalidade.slug, c.modalidade])).values()].map((mod) => {
    const daModalidade = indices.filter((i) => categorias[i].modalidade.slug === mod.slug);
    return { ...mod, indices: daModalidade, feitas: daModalidade.filter((i) => !falta(i)).length };
  });
  const visiveis = modalidades.filter((mod) => !soFalta || mod.slug === m.slug || mod.feitas < mod.indices.length);
  const daAtual = modalidades.find((mod) => mod.slug === m.slug)!;
  const abas = daAtual.indices.filter((i) => !soFalta || i === atual || falta(i));

  function muda(novo: Resultado) {
    setItens((x) => x.map((item, i) => (i === atual ? novo : item)));
    setSituacoes((s) => s.map((item, i) => (i === atual ? "alterado" : item)));
    setAviso("");
  }

  function trocarCategoria(i: number) {
    setAtual(i);
    setErros([]);
    setAviso("");
    setAbrirJogos(false);
  }

  function escolherModalidade(slug: string) {
    const mod = modalidades.find((x) => x.slug === slug)!;
    trocarCategoria((soFalta ? mod.indices.find(falta) : undefined) ?? mod.indices[0]);
  }

  function salvar(publicar: boolean) {
    const encontrados = validarResultado(r);
    setErros(encontrados);
    setAviso("");
    if (encontrados.length > 0) return;
    const indice = atual;
    iniciar(async () => {
      const resposta = await salvarResultado(cat.categoriaId, r, publicar);
      if (resposta.erro) {
        setErros([resposta.erro]);
        return;
      }
      setSituacoes((s) => s.map((item, i) => (i === indice ? (publicar ? "publicado" : "rascunho") : item)));
      setAviso(`${m.nome}, ${cat.categoria}: ${resposta.mensagem}`);
    });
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

  const temJogos = (r.grupos?.length ?? 0) > 0 || (r.mataMata?.length ?? 0) > 0;
  const mostrarJogos = m.formato !== "individual" || temJogos || abrirJogos;
  const quem = unidade[m.formato];
  const botaoSalvar = (
    <span className="flex flex-wrap gap-2">
      <button type="button" disabled={enviando} className={botao("principal")} onClick={() => salvar(true)}>
        <Icone nome="check" tamanho={18} />
        {enviando ? "Salvando…" : "Publicar no site"}
      </button>
      <button type="button" disabled={enviando} className={botao("fantasma")} onClick={() => salvar(false)}>
        {situacoes[atual] === "publicado" ? "Tirar do site" : "Salvar sem publicar"}
      </button>
    </span>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Modalidades" className="cartao flex flex-col gap-4 p-4 lg:sticky lg:top-6">
          <div className="flex flex-col gap-2 px-1">
            <p className="text-sm text-tinta-2">
              <strong className="text-marinho">
                {feitas} de {categorias.length}
              </strong>{" "}
              categorias com resultado
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-nevoa" aria-hidden>
              <div className="h-full rounded-full bg-azul" style={{ width: `${Math.round((feitas / categorias.length) * 100)}%` }} />
            </div>
            <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-tinta-2">
              <input type="checkbox" className="size-4 accent-marinho" checked={soFalta} onChange={(e) => setSoFalta(e.target.checked)} />
              Mostrar só o que falta lançar
            </label>
          </div>

          <Campo rotulo="Modalidade" className="lg:hidden">
            {(id) => (
              <select id={id} className="campo" value={m.slug} onChange={(e) => escolherModalidade(e.target.value)}>
                {visiveis.map((mod) => (
                  <option key={mod.slug} value={mod.slug}>
                    {mod.nome} ({mod.feitas} de {mod.indices.length})
                  </option>
                ))}
              </select>
            )}
          </Campo>

          <ul className="hidden flex-col gap-1 lg:flex">
            {visiveis.map((mod) => {
              const ativa = mod.slug === m.slug;
              const completa = mod.feitas === mod.indices.length;
              return (
                <li key={mod.slug}>
                  <button
                    type="button"
                    aria-current={ativa ? "true" : undefined}
                    onClick={() => escolherModalidade(mod.slug)}
                    className={cx(
                      "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
                      ativa ? "bg-marinho text-white" : "text-tinta hover:bg-nevoa",
                    )}
                  >
                    <span className={cx("flex size-9 shrink-0 items-center justify-center rounded-lg", circulo(mod.cor))}>
                      <PictogramaModalidade modalidade={mod} tamanho={20} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-bold">{mod.nome}</span>
                      <span className={cx("text-xs", ativa ? "text-white/80" : "text-tinta-3")}>
                        {mod.feitas} de {mod.indices.length} com resultado
                      </span>
                    </span>
                    {completa && (
                      <span className={cx("flex size-5 shrink-0 items-center justify-center rounded-full", ativa ? "bg-white text-marinho" : "bg-verde-claro text-verde-escuro")}>
                        <Icone nome="check" tamanho={13} traco={3} />
                        <span className="sr-only">completa</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex min-w-0 flex-col gap-5">
          <div className="cartao flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className={cx("flex size-12 shrink-0 items-center justify-center rounded-xl", circulo(m.cor))}>
                <PictogramaModalidade modalidade={m} tamanho={28} />
              </span>
              <div className="flex min-w-40 flex-1 flex-col">
                <h2 className="text-2xl font-bold text-marinho">{m.nome}</h2>
                <p className="hidden text-sm text-tinta-3 sm:block">Escolha a categoria para lançar ou corrigir o resultado.</p>
              </div>
              <Link href={`/resultados/${eventoSlug}`} className={botao("secundario", "sm")}>
                <Icone nome="olho" tamanho={16} /> Resultados no site
              </Link>
            </div>
            <div role="group" aria-label={`Categorias de ${m.nome}`} className="flex flex-wrap gap-2">
              {abas.map((i) => {
                const ativa = i === atual;
                const s = selos[situacoes[i]];
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={ativa}
                    onClick={() => trocarCategoria(i)}
                    className={cx(
                      "flex min-h-11 items-center gap-2 rounded-xl border-2 px-3 text-sm font-semibold transition-colors",
                      ativa ? "border-marinho bg-marinho text-white" : "border-linha bg-white text-tinta hover:border-azul",
                    )}
                  >
                    {categorias[i].categoria}
                    <span className={cx("rounded-full px-2 py-0.5 text-xs", ativa ? "bg-white/15 text-white" : s.classe)}>{s.curto}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-xl font-bold text-marinho">{cat.categoria}</h3>
              <span className={cx("rounded-full px-2.5 py-1 text-xs font-bold", selos[situacoes[atual]].classe)}>{selos[situacoes[atual]].rotulo}</span>
            </div>
            <div className="hidden sm:block">{botaoSalvar}</div>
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
              <h4 id="titulo-final" className="text-lg font-bold text-marinho">
                Classificação final
              </h4>
              <p className="text-sm text-tinta-3">Do campeão para baixo. Aparece no site quando a categoria não tem jogos e na lista de campeões.</p>
            </div>
            {nomes.length === 0 ? (
              <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-dashed border-linha p-4">
                <p className="text-sm text-tinta-2">Ninguém na classificação ainda. Comece pelo campeão e siga a ordem de chegada.</p>
                <button type="button" className={botao("secundario")} onClick={() => mudaClassificacao([""])}>
                  <Icone nome="mais" tamanho={18} /> Adicionar campeão
                </button>
              </div>
            ) : (
              <>
                <ol className="flex flex-col gap-2">
                  {nomes.map((nome, i) => (
                    <li key={i} className="flex items-end gap-2">
                      <Campo rotulo={`${i + 1}º lugar`} className="flex-1">
                        {(id) => (
                          <>
                            <input
                              id={id}
                              className="campo"
                              list="classificacao-categoria"
                              value={nome}
                              onChange={(e) => mudaClassificacao(nomes.map((n, k) => (k === i ? e.target.value : n)))}
                            />
                            <MarcaInscrito nome={nome} inscritos={r.inscritos ?? []} />
                          </>
                        )}
                      </Campo>
                      <BotaoIcone icone="setaBaixo" girar rotulo={`Subir ${nome || `${i + 1}º lugar`}`} onClick={() => mover(i, -1)} disabled={i === 0} />
                      <BotaoIcone icone="setaBaixo" rotulo={`Descer ${nome || `${i + 1}º lugar`}`} onClick={() => mover(i, 1)} disabled={i === nomes.length - 1} />
                      <BotaoIcone icone="lixo" rotulo={`Remover ${nome || `${i + 1}º lugar`}`} onClick={() => mudaClassificacao(nomes.filter((_, k) => k !== i))} perigo />
                    </li>
                  ))}
                </ol>
                <button type="button" className={`${botao("secundario")} self-start`} onClick={() => mudaClassificacao([...nomes, ""])}>
                  <Icone nome="mais" tamanho={18} /> Adicionar {quem}
                </button>
              </>
            )}
            <datalist id="classificacao-categoria">
              {sugestoesClassificacao.map((e) => (
                <option key={e} value={e} />
              ))}
            </datalist>
          </section>

          {r.doChaveamento ? (
            <div className="flex flex-col gap-3 rounded-2xl border-2 border-azul bg-azul-claro/40 p-4 text-sm text-tinta">
              <p className="flex items-start gap-2 font-semibold text-marinho">
                <Icone nome="chave" tamanho={18} /> Os jogos desta categoria vêm do chaveamento.
              </p>
              <p>
                Grupos, mata-mata e placares são lançados no chaveamento e chegam aqui sozinhos. Quando a chave termina, a classificação final também é
                preenchida (você ainda pode ajustar). Aqui você confere e publica.
              </p>
              <Link href={`/admin/eventos/${eventoSlug}/chaveamento/${cat.categoriaId}`} className={`${botao("secundario", "sm")} self-start`}>
                Abrir o chaveamento
              </Link>
            </div>
          ) : mostrarJogos ? (
            <>
              <section aria-labelledby="titulo-grupos" className="flex flex-col gap-4">
                <div>
                  <h4 id="titulo-grupos" className="text-lg font-bold text-marinho">
                    Fase de grupos
                  </h4>
                  <p className="text-sm text-tinta-3">Cadastre as equipes e os placares. A tabela do grupo é calculada sozinha.</p>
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
                  onClick={() =>
                    muda({
                      ...r,
                      grupos: [...(r.grupos ?? []), { nome: `Grupo ${String.fromCharCode(65 + (r.grupos?.length ?? 0))}`, equipes: [], classificados: 2, jogos: [] }],
                    })
                  }
                >
                  <Icone nome="mais" tamanho={18} /> Adicionar grupo
                </button>
              </section>

              <section aria-labelledby="titulo-mata" className="flex flex-col gap-4">
                <div>
                  <h4 id="titulo-mata" className="text-lg font-bold text-marinho">
                    Mata-mata
                  </h4>
                  <p className="text-sm text-tinta-3">Semifinal, disputa de 3º lugar, final. Uma fase chamada “Final” vira o destaque no site.</p>
                </div>
                <EditorMataMata fases={r.mataMata ?? []} equipes={equipesDaCategoria} local={local} muda={(f) => muda({ ...r, mataMata: f })} />
              </section>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-linha bg-white/60 p-4 text-sm text-tinta-2">
              <span>Modalidade individual: a classificação final basta.</span>
              <button type="button" className={botao("fantasma", "sm")} onClick={() => setAbrirJogos(true)}>
                Esta categoria teve jogos
              </button>
            </div>
          )}

          <div className="sticky bottom-0 z-10 -mx-4 border-t border-linha bg-white/95 px-4 py-3 backdrop-blur sm:hidden">
            <div className="[&_button]:w-full">{botaoSalvar}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Diz se o colocado é um inscrito da categoria (entra no histórico do atleta) ou um nome de fora. */
function MarcaInscrito({ nome, inscritos }: { nome: string; inscritos: string[] }) {
  const marca = marcaDoNome(nome, inscritos);
  if (!marca) return null;
  return marca === "inscrito" ? (
    <span className="mt-1 block text-xs font-bold text-verde-escuro">Inscrito</span>
  ) : (
    <span className="mt-1 block text-xs text-tinta-3">Fora da lista · não entra no histórico</span>
  );
}
