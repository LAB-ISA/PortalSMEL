"use client";

import Image from "next/image";
import { useActionState, useEffect, useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { LIMITE_DESCRICAO_FOTO, TIPOS_FOTO, validarDescricaoFoto, validarFoto } from "@/lib/fotos";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { removerFotoCapa, salvarFoto } from "@/app/admin/(painel)/acoes-conteudo";

export type TipoItemFoto = "Evento" | "Projeto" | "Notícia" | "Página" | "Modalidade";

export interface ItemFoto {
  /** Chave única na lista. */
  id: string;
  tipo: TipoItemFoto;
  /** Para onde a foto vai: capa de evento, projeto, notícia ou de uma página do site. */
  alvo: "evento" | "projeto" | "noticia" | "pagina" | "modalidade";
  /** Id do evento, projeto ou notícia; nas páginas, a chave (eventos, projetos…). */
  alvoId: string;
  nome: string;
  imagem: string | null;
  /** Onde a foto aparece no site. */
  href: string;
  /** Páginas e modalidades: a organização já trocou a foto padrão (aparece "Voltar à foto padrão"). */
  personalizada?: boolean;
}

const filtros: ("Todos" | TipoItemFoto)[] = ["Todos", "Evento", "Projeto", "Notícia", "Página"];
const rotuloFiltro: Record<(typeof filtros)[number], string> = {
  Todos: "Todos",
  Evento: "Eventos",
  Projeto: "Projetos",
  Notícia: "Notícias",
  Página: "Páginas",
  Modalidade: "Modalidades",
};

/** Troca das fotos de capa do site pela organização. A foto é conferida aqui e enviada à API, que a converte em WebP. */
export function GestaoFotos({ itens }: { itens: ItemFoto[] }) {
  const [filtro, setFiltro] = useState<(typeof filtros)[number]>("Todos");
  const [editando, setEditando] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");

  const visiveis = filtro === "Todos" ? itens : itens.filter((i) => i.tipo === filtro);

  return (
    <div className="flex flex-col gap-6">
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
              {rotuloFiltro[f]}
            </button>
          ))}
        </div>
        <p role="status" className={cx("text-sm font-semibold text-verde-escuro", !aviso && "sr-only")}>
          {aviso}
        </p>
      </div>

      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visiveis.map((item) => (
          <li key={item.id} className="flex flex-col overflow-hidden cartao">
            <span className="relative block aspect-[16/10] bg-nevoa">
              {item.imagem ? (
                <Image src={item.imagem} alt="" fill sizes="(min-width: 1280px) 360px, (min-width: 640px) 50vw, 100vw" className="object-cover" />
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-tinta-3">Sem foto</span>
              )}
              <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold text-azul-escuro">{item.tipo}</span>
              {item.alvo === "pagina" && !item.personalizada && (
                <span className="absolute right-3 top-3 rounded-full bg-tinta/70 px-2.5 py-0.5 text-xs font-semibold text-white">Foto padrão</span>
              )}
            </span>
            <div className="flex flex-1 flex-col gap-3 p-4">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-lg font-bold leading-snug text-tinta">{item.nome}</h2>
                <a href={item.href} target="_blank" rel="noopener noreferrer" className="self-start text-sm font-semibold text-azul hover:underline">
                  Ver no site <span className="sr-only">(abre em nova aba)</span>
                </a>
              </div>
              {editando === item.id ? (
                <EditorFoto
                  item={item}
                  aoCancelar={() => setEditando(null)}
                  aoConcluir={(mensagem) => {
                    setAviso(`${item.nome}: ${mensagem}`);
                    setEditando(null);
                  }}
                />
              ) : (
                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAviso("");
                      setEditando(item.id);
                    }}
                    className={botao("secundario", "sm")}
                  >
                    <Icone nome="upload" tamanho={16} /> Trocar foto
                  </button>
                  {item.alvo === "pagina" && item.personalizada && <VoltarPadrao item={item} aoConcluir={setAviso} />}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A foto de capa de um só item (ex.: na tela de dados do evento), com o mesmo editor da tela de fotos. */
export function FotoCapa({ item }: { item: ItemFoto }) {
  const [editando, setEditando] = useState(false);
  const [aviso, setAviso] = useState("");

  return (
    <section aria-labelledby={`capa-${item.id}`} className="cartao flex flex-col gap-4 p-5 sm:flex-row sm:p-6">
      <span className="relative block aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl bg-nevoa sm:w-72">
        {item.imagem ? (
          <Image src={item.imagem} alt="" fill sizes="(min-width: 640px) 288px, 100vw" className="object-cover" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-tinta-3">Sem foto</span>
        )}
      </span>
      <div className="flex flex-1 flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id={`capa-${item.id}`} className="text-lg font-bold text-tinta">
            Foto de capa
          </h2>
          <p className="text-sm text-tinta-3">Aparece no cartão e no topo da página no site. Use fotos com autorização de uso de imagem.</p>
          <a href={item.href} target="_blank" rel="noopener noreferrer" className="self-start text-sm font-semibold text-azul hover:underline">
            Ver no site <span className="sr-only">(abre em nova aba)</span>
          </a>
        </div>
        <p role="status" className={cx("text-sm font-semibold text-verde-escuro", !aviso && "sr-only")}>
          {aviso}
        </p>
        {editando ? (
          <EditorFoto
            item={item}
            aoCancelar={() => setEditando(false)}
            aoConcluir={(mensagem) => {
              setAviso(mensagem);
              setEditando(false);
            }}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAviso("");
                setEditando(true);
              }}
              className={botao("secundario", "sm")}
            >
              <Icone nome="upload" tamanho={16} /> Trocar foto
            </button>
            {item.personalizada && <VoltarPadrao item={item} aoConcluir={setAviso} />}
          </div>
        )}
      </div>
    </section>
  );
}

function VoltarPadrao({ item, aoConcluir }: { item: ItemFoto; aoConcluir: (mensagem: string) => void }) {
  const [estado, enviar, enviando] = useActionState(async (anterior: EstadoFormulario, form: FormData) => {
    const r = await removerFotoCapa(anterior, form);
    if (r.ok) aoConcluir(`${item.nome}: ${r.mensagem}`);
    return r;
  }, estadoInicial);
  return (
    <form action={enviar}>
      <input type="hidden" name="alvo" value={item.alvo} />
      <input type="hidden" name="id" value={item.alvoId} />
      <button type="submit" disabled={enviando} className={botao("fantasma", "sm")}>
        Voltar à foto padrão
      </button>
      {estado.erro && <p className="text-sm font-semibold text-pink-profundo">{estado.erro}</p>}
    </form>
  );
}

function EditorFoto({ item, aoConcluir, aoCancelar }: { item: ItemFoto; aoConcluir: (mensagem: string) => void; aoCancelar: () => void }) {
  const [previa, setPrevia] = useState<string | null>(null);
  const [temArquivo, setTemArquivo] = useState(false);
  const [descricao, setDescricao] = useState("");
  const [erroArquivo, setErroArquivo] = useState<string | undefined>();
  const [erroDescricao, setErroDescricao] = useState<string | undefined>();
  const [estado, enviar, enviando] = useActionState(async (anterior: EstadoFormulario, form: FormData) => {
    const r = await salvarFoto(anterior, form);
    if (r.ok) aoConcluir(r.mensagem ?? "Foto trocada.");
    return r;
  }, estadoInicial);
  const idBase = `foto-${item.id}`;

  // A prévia sai da memória quando troca de arquivo ou fecha o editor.
  useEffect(() => {
    return () => {
      if (previa) URL.revokeObjectURL(previa);
    };
  }, [previa]);

  const escolher = (f: File | undefined) => {
    setPrevia(null);
    setTemArquivo(false);
    if (!f) return;
    const erro = validarFoto(f);
    setErroArquivo(erro);
    if (erro) return;
    setTemArquivo(true);
    setPrevia(URL.createObjectURL(f));
  };

  // Confere antes de mandar; se faltar algo, nem chega ao servidor.
  const conferir = (e: React.FormEvent) => {
    const erroD = validarDescricaoFoto(descricao);
    setErroDescricao(erroD);
    if (!temArquivo) setErroArquivo((atual) => atual ?? "Escolha a foto.");
    if (!temArquivo || erroD) e.preventDefault();
  };

  return (
    <form action={enviar} onSubmit={conferir} noValidate className="flex flex-col gap-3 rounded-2xl bg-nevoa p-3">
      <input type="hidden" name="alvo" value={item.alvo} />
      <input type="hidden" name="id" value={item.alvoId} />
      <div className="flex flex-col gap-1">
        <label htmlFor={`${idBase}-arquivo`} className="text-sm font-semibold text-tinta">
          Foto (JPG, PNG ou WebP, até 5 MB)
        </label>
        <input
          id={`${idBase}-arquivo`}
          name="arquivo"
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
          name="descricao"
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
      {estado.erro && (
        <p role="alert" className="text-sm font-semibold text-pink-profundo">
          {estado.erro}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={enviando} className={botao("principal", "sm")}>
          {enviando ? "Enviando…" : "Enviar foto"}
        </button>
        <button type="button" onClick={aoCancelar} className={botao("fantasma", "sm")}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
