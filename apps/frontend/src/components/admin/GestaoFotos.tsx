"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { LIMITE_DESCRICAO_FOTO, TIPOS_FOTO, validarDescricaoFoto, validarFoto } from "@/lib/fotos";

export type TipoItemFoto = "Evento" | "Projeto" | "Notícia";

export interface ItemFoto {
  id: string;
  tipo: TipoItemFoto;
  nome: string;
  /** Foto atual (fictícia por enquanto). */
  imagem?: string;
  /** Onde a foto aparece no site. */
  href: string;
}

interface FotoNova {
  url: string;
  descricao: string;
  arquivo: string;
}

const filtros: ("Todos" | TipoItemFoto)[] = ["Todos", "Evento", "Projeto", "Notícia"];

/**
 * Troca das fotos do site pela organização. Protótipo: a foto é validada e mostrada em prévia, mas ainda não é
 * enviada. Quando a API de fotos existir, o envio entra em `salvar` (multipart com o arquivo e a descrição).
 */
export function GestaoFotos({ itens }: { itens: ItemFoto[] }) {
  const [filtro, setFiltro] = useState<(typeof filtros)[number]>("Todos");
  const [novas, setNovas] = useState<Record<string, FotoNova>>({});
  const [editando, setEditando] = useState<string | null>(null);
  const urls = useRef<string[]>([]);

  // Libera as prévias da memória quando sai da página.
  useEffect(() => {
    const criadas = urls.current;
    return () => criadas.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const visiveis = filtro === "Todos" ? itens : itens.filter((i) => i.tipo === filtro);
  const prontas = Object.keys(novas).length;

  return (
    <div className="flex flex-col gap-6">
      <p className="flex items-start gap-3 rounded-3xl border border-amarelo bg-amarelo/15 p-4 text-sm text-tinta">
        <Icone nome="alerta" tamanho={20} className="mt-0.5 shrink-0" />
        <span>
          <strong>Protótipo.</strong> As fotos do site ainda são de exemplo. Você já pode escolher as fotos reais e conferir como
          ficam; o envio para o site é ligado quando o servidor de fotos estiver pronto.
        </span>
      </p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Mostrar" className="flex flex-wrap gap-2">
          {filtros.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filtro === f}
              onClick={() => setFiltro(f)}
              className={cx(
                "min-h-10 rounded-full px-4 text-sm font-semibold transition-colors",
                filtro === f ? "bg-azul-escuro text-white" : "bg-white text-tinta-2 ring-1 ring-linha hover:ring-azul",
              )}
            >
              {f === "Todos" ? "Todos" : `${f === "Notícia" ? "Notícias" : `${f}s`}`}
            </button>
          ))}
        </div>
        <p aria-live="polite" className="text-sm font-semibold text-tinta-3">
          {prontas > 0 ? `${prontas} ${prontas === 1 ? "foto pronta" : "fotos prontas"} para enviar` : "Nenhuma foto trocada ainda"}
        </p>
      </div>

      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visiveis.map((item) => {
          const nova = novas[item.id];
          return (
            <li key={item.id} className="flex flex-col overflow-hidden rounded-3xl border border-linha bg-white">
              <span className="relative block aspect-[16/10] bg-nevoa">
                {nova ? (
                  <Image src={nova.url} alt={nova.descricao} fill unoptimized className="object-cover" />
                ) : item.imagem ? (
                  <Image src={item.imagem} alt="" fill sizes="(min-width: 1280px) 360px, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-tinta-3">Sem foto</span>
                )}
                <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold text-azul-escuro">{item.tipo}</span>
                {nova ? (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-verde-escuro px-2.5 py-0.5 text-xs font-bold text-white">
                    <Icone nome="check" tamanho={13} /> Pronta para enviar
                  </span>
                ) : (
                  <span className="absolute right-3 top-3 rounded-full bg-tinta/70 px-2.5 py-0.5 text-xs font-semibold text-white">Foto de exemplo</span>
                )}
              </span>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex flex-col gap-0.5">
                  <h2 className="text-lg font-bold leading-snug text-tinta">{item.nome}</h2>
                  <a href={item.href} target="_blank" rel="noopener noreferrer" className="self-start text-sm font-semibold text-azul hover:underline">
                    Ver no site <span className="sr-only">(abre em nova aba)</span>
                  </a>
                </div>
                {nova && <p className="text-sm text-tinta-2">Descrição: {nova.descricao}</p>}
                {editando === item.id ? (
                  <EditorFoto
                    item={item}
                    aoCancelar={() => setEditando(null)}
                    aoSalvar={(foto) => {
                      urls.current.push(foto.url);
                      setNovas((n) => {
                        if (n[item.id]) URL.revokeObjectURL(n[item.id].url);
                        return { ...n, [item.id]: foto };
                      });
                      setEditando(null);
                    }}
                  />
                ) : (
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    <button type="button" onClick={() => setEditando(item.id)} className={botao("secundario", "sm")}>
                      <Icone nome="upload" tamanho={16} /> {nova ? "Escolher outra" : "Trocar foto"}
                    </button>
                    {nova && (
                      <button
                        type="button"
                        onClick={() =>
                          setNovas((n) => {
                            const { [item.id]: removida, ...resto } = n;
                            URL.revokeObjectURL(removida.url);
                            return resto;
                          })
                        }
                        className={botao("fantasma", "sm")}
                      >
                        Desfazer
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EditorFoto({ item, aoSalvar, aoCancelar }: { item: ItemFoto; aoSalvar: (f: FotoNova) => void; aoCancelar: () => void }) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [descricao, setDescricao] = useState("");
  const [erroArquivo, setErroArquivo] = useState<string | undefined>();
  const [erroDescricao, setErroDescricao] = useState<string | undefined>();
  const salvo = useRef(false);
  const idBase = `foto-${item.id}`;

  // Se cancelar ou trocar de arquivo, a prévia que não foi salva é liberada.
  useEffect(() => {
    return () => {
      if (previa && !salvo.current) URL.revokeObjectURL(previa);
    };
  }, [previa]);

  const escolher = (f: File | undefined) => {
    setArquivo(null);
    setPrevia(null);
    if (!f) return;
    const erro = validarFoto(f);
    setErroArquivo(erro);
    if (erro) return;
    setArquivo(f);
    setPrevia(URL.createObjectURL(f));
  };

  const salvar = (e: React.FormEvent) => {
    e.preventDefault();
    const erroD = validarDescricaoFoto(descricao);
    setErroDescricao(erroD);
    if (!arquivo || !previa) {
      setErroArquivo((atual) => atual ?? "Escolha a foto.");
      return;
    }
    if (erroD) return;
    salvo.current = true;
    aoSalvar({ url: previa, descricao: descricao.trim(), arquivo: arquivo.name });
  };

  return (
    <form onSubmit={salvar} noValidate className="flex flex-col gap-3 rounded-2xl bg-nevoa p-3">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${idBase}-arquivo`} className="text-sm font-semibold text-tinta">
          Foto (JPG, PNG ou WebP, até 5 MB)
        </label>
        <input
          id={`${idBase}-arquivo`}
          type="file"
          accept={TIPOS_FOTO.join(",")}
          aria-invalid={Boolean(erroArquivo)}
          aria-describedby={erroArquivo ? `${idBase}-erro-arquivo` : undefined}
          onChange={(e) => escolher(e.target.files?.[0])}
          className="text-sm file:mr-3 file:min-h-10 file:rounded-full file:border-0 file:bg-azul-escuro file:px-4 file:font-semibold file:text-white"
        />
        {erroArquivo && (
          <p id={`${idBase}-erro-arquivo`} className="text-sm font-semibold text-pink-profundo">
            {erroArquivo}
          </p>
        )}
      </div>
      {previa && (
        <span className="relative block aspect-[16/10] overflow-hidden rounded-xl">
          <Image src={previa} alt="Prévia da foto escolhida" fill unoptimized className="object-cover" />
        </span>
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor={`${idBase}-descricao`} className="text-sm font-semibold text-tinta">
          Descrição da foto
        </label>
        <textarea
          id={`${idBase}-descricao`}
          rows={2}
          maxLength={LIMITE_DESCRICAO_FOTO}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          aria-invalid={Boolean(erroDescricao)}
          aria-describedby={`${idBase}-ajuda`}
          placeholder="Ex.: Duplas de futevôlei na areia da Praia de Itaúna"
          className="campo text-sm"
        />
        <p id={`${idBase}-ajuda`} className={cx("text-xs", erroDescricao ? "font-semibold text-pink-profundo" : "text-tinta-3")}>
          {erroDescricao ?? `Lida por quem usa leitor de tela. ${descricao.length}/${LIMITE_DESCRICAO_FOTO}`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={botao("principal", "sm")}>
          Usar esta foto
        </button>
        <button type="button" onClick={aoCancelar} className={botao("fantasma", "sm")}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
