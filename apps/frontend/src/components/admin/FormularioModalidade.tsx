"use client";

import Link from "next/link";
import { useState } from "react";
import { CardModalidade } from "@/components/site/CardModalidade";
import { Icone } from "@/components/ui/Icone";
import { botao, corOnda, cx } from "@/lib/estilos";
import type { CorOnda, Formato, Modalidade, NomeIcone, SituacaoModalidade } from "@/lib/tipos";

const opcoesDocumentos = [
  "Documento de identidade (RG ou CNH)",
  "Atestado médico",
  "Termo de responsabilidade assinado",
  "Comprovante de habilidade em natação",
  "Comprovante de filiação à federação",
];

const formatos: { id: Formato; titulo: string; texto: string; icone: NomeIcone }[] = [
  { id: "individual", titulo: "Individual", texto: "Cada atleta faz a própria inscrição.", icone: "cracha" },
  { id: "dupla", titulo: "Dupla", texto: "Quem inscreve convida o parceiro por e-mail.", icone: "pessoas" },
  { id: "equipe", titulo: "Equipe", texto: "O capitão convida os atletas por e-mail.", icone: "pessoas" },
];

const cores: { id: CorOnda; nome: string }[] = [
  { id: "turquesa", nome: "Turquesa" },
  { id: "ciano", nome: "Ciano" },
  { id: "amarelo", nome: "Amarelo" },
  { id: "laranja", nome: "Laranja" },
  { id: "magenta", nome: "Magenta" },
  { id: "roxo", nome: "Roxo" },
];

const icones: NomeIcone[] = ["ondas", "bola", "remo", "raquete", "pessoas", "sol"];

const situacoes: { id: SituacaoModalidade; rotulo: string }[] = [
  { id: "em_breve", rotulo: "Em breve" },
  { id: "aberta", rotulo: "Inscrições abertas" },
  { id: "encerrada", rotulo: "Encerrada" },
];

/** `base`: endereço da área do evento no painel (ex.: /admin/eventos/festival-de-verao-2027). */
export function FormularioModalidade({ inicial, base }: { inicial?: Modalidade; base: string }) {
  const [f, setF] = useState({
    nome: inicial?.nome ?? "",
    descricao: inicial?.descricao ?? "",
    local: inicial?.local ?? "",
    data: inicial?.data ?? "",
    horario: inicial?.horario ?? "",
    responsavel: inicial?.responsavel ?? "",
    idadeMinima: inicial?.idadeMinima ?? 14,
    formato: inicial?.formato ?? ("individual" as Formato),
    atletasMin: inicial?.atletasMin ?? 1,
    atletasMax: inicial?.atletasMax ?? 1,
    cor: inicial?.cor ?? ("turquesa" as CorOnda),
    icone: inicial?.icone ?? ("ondas" as NomeIcone),
    situacao: inicial?.situacao ?? ("em_breve" as SituacaoModalidade),
  });
  const [docs, setDocs] = useState<string[]>(inicial?.documentos ?? opcoesDocumentos.slice(0, 3));
  const [extras, setExtras] = useState<string[]>([]);
  const [novoDoc, setNovoDoc] = useState("");
  const [salvo, setSalvo] = useState(false);

  const muda = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setSalvo(false);
    setF((x) => ({ ...x, [k]: v }));
  };

  function escolherFormato(formato: Formato) {
    setSalvo(false);
    setF((x) => ({
      ...x,
      formato,
      atletasMin: formato === "individual" ? 1 : formato === "dupla" ? 2 : Math.max(3, x.atletasMin),
      atletasMax: formato === "individual" ? 1 : formato === "dupla" ? 2 : Math.max(6, x.atletasMax),
    }));
  }

  const previa: Modalidade = {
    id: inicial?.id ?? "nova",
    slug: inicial?.slug ?? "nova",
    nome: f.nome || "Nome da modalidade",
    formato: f.formato,
    atletasMin: f.atletasMin,
    atletasMax: f.atletasMax,
    descricao: f.descricao,
    local: f.local || "Local",
    data: f.data || "Data",
    horario: f.horario,
    idadeMinima: f.idadeMinima,
    cor: f.cor,
    icone: f.icone,
    situacao: f.situacao,
    documentos: docs,
    responsavel: f.responsavel,
    // O painel ainda é só do Festival (fase 4 do portal leva o admin para todos os eventos).
    eventoSlug: inicial?.eventoSlug ?? "festival-de-verao-2027",
    dataISO: inicial?.dataISO ?? "2027-01-09",
    categorias: inicial?.categorias ?? [
      { id: "a", nome: "Categoria A", descricao: "", faixaEtaria: "18+", genero: "livre", vagas: 20, inscritos: 0, listaEspera: 0 },
      { id: "b", nome: "Categoria B", descricao: "", faixaEtaria: "18+", genero: "livre", vagas: 20, inscritos: 0, listaEspera: 0 },
    ],
  };

  const todasOpcoes = [...opcoesDocumentos, ...extras];
  const cartao = "flex flex-col gap-4 cartao p-5 sm:p-6";

  return (
    <form
      className="grid gap-6 lg:grid-cols-[1fr_320px]"
      onSubmit={(e) => {
        e.preventDefault();
        setSalvo(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
    >
      <div className="flex flex-col gap-6">
        {salvo && (
          <p role="status" className="flex items-center gap-3 rounded-2xl border-2 border-turquesa bg-turquesa-claro p-4 text-sm font-semibold text-turquesa-profundo">
            <Icone nome="check" /> Modalidade salva. No protótipo nada é gravado de verdade.
          </p>
        )}

        <fieldset className={cartao}>
          <legend className="float-left mb-1 w-full text-lg font-bold">Informações</legend>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="m-nome" className="rotulo">
              Nome da modalidade
            </label>
            <input id="m-nome" className="campo" required value={f.nome} onChange={(e) => muda("nome", e.target.value)} placeholder="Ex.: Corrida na areia 5 km" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="m-desc" className="rotulo">
              Descrição para o participante
            </label>
            <textarea id="m-desc" rows={3} className="campo py-3" value={f.descricao} onChange={(e) => muda("descricao", e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-local" className="rotulo">
                Local
              </label>
              <input id="m-local" className="campo" value={f.local} onChange={(e) => muda("local", e.target.value)} placeholder="Praia de Itaúna" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-resp" className="rotulo">
                Coordenação
              </label>
              <input id="m-resp" className="campo" value={f.responsavel} onChange={(e) => muda("responsavel", e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-data" className="rotulo">
                Data
              </label>
              <input id="m-data" className="campo" value={f.data} onChange={(e) => muda("data", e.target.value)} placeholder="16 e 17 de janeiro" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-hora" className="rotulo">
                Horário
              </label>
              <input id="m-hora" className="campo" value={f.horario} onChange={(e) => muda("horario", e.target.value)} placeholder="7h às 13h" />
            </div>
          </div>
        </fieldset>

        <fieldset className={cartao}>
          <legend className="float-left mb-1 w-full text-lg font-bold">Formato da inscrição</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {formatos.map((o) => (
              <label
                key={o.id}
                className={cx(
                  "flex cursor-pointer flex-col gap-2 rounded-2xl border-2 p-4 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-turquesa",
                  f.formato === o.id ? "border-azul bg-azul-claro" : "border-linha hover:border-borda",
                )}
              >
                <input type="radio" name="formato" className="sr-only" checked={f.formato === o.id} onChange={() => escolherFormato(o.id)} />
                <span className="flex items-center justify-between">
                  <Icone nome={o.icone} />
                  {f.formato === o.id && <Icone nome="check" tamanho={18} traco={2.6} className="text-azul" />}
                </span>
                <span className="font-bold">{o.titulo}</span>
                <span className="text-sm text-tinta-2">{o.texto}</span>
              </label>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-min" className="rotulo">
                Mínimo de atletas
              </label>
              <input
                id="m-min"
                type="number"
                min={1}
                className="campo"
                value={f.atletasMin}
                disabled={f.formato !== "equipe"}
                onChange={(e) => muda("atletasMin", Number(e.target.value))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-max" className="rotulo">
                Máximo de atletas
              </label>
              <input
                id="m-max"
                type="number"
                min={f.atletasMin}
                className="campo"
                value={f.atletasMax}
                disabled={f.formato !== "equipe"}
                onChange={(e) => muda("atletasMax", Number(e.target.value))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-idade" className="rotulo">
                Idade mínima
              </label>
              <input id="m-idade" type="number" min={5} className="campo" value={f.idadeMinima} onChange={(e) => muda("idadeMinima", Number(e.target.value))} />
            </div>
          </div>
          <p className="ajuda">Menores de 18 anos sempre precisam da autorização do responsável, enviada por e-mail.</p>
        </fieldset>

        <fieldset className={cartao}>
          <legend className="float-left mb-1 w-full text-lg font-bold">Documentos exigidos</legend>
          <div className="flex flex-col gap-2">
            {todasOpcoes.map((d) => {
              const marcado = docs.includes(d);
              return (
                <label key={d} className={cx("flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-2 text-sm", marcado ? "border-turquesa bg-turquesa-claro" : "border-linha")}>
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-turquesa-escuro"
                    checked={marcado}
                    onChange={(e) => {
                      setSalvo(false);
                      setDocs((x) => (e.target.checked ? [...x, d] : x.filter((y) => y !== d)));
                    }}
                  />
                  <span className="font-semibold">{d}</span>
                </label>
              );
            })}
          </div>
          <div className="flex gap-2">
            <label htmlFor="m-novodoc" className="sr-only">
              Outro documento
            </label>
            <input id="m-novodoc" className="campo flex-1" placeholder="Outro documento…" value={novoDoc} onChange={(e) => setNovoDoc(e.target.value)} />
            <button
              type="button"
              className={botao("secundario")}
              onClick={() => {
                const v = novoDoc.trim();
                if (!v || todasOpcoes.includes(v)) return;
                setExtras((x) => [...x, v]);
                setDocs((x) => [...x, v]);
                setNovoDoc("");
              }}
            >
              <Icone nome="mais" tamanho={18} /> Adicionar
            </button>
          </div>
        </fieldset>

        <fieldset className={cartao}>
          <legend className="float-left mb-1 w-full text-lg font-bold">Aparência no site</legend>
          <div className="flex flex-col gap-2">
            <span className="rotulo">Cor da onda</span>
            <div className="flex flex-wrap gap-2">
              {cores.map((c) => (
                <label key={c.id} className="cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-turquesa rounded-full">
                  <input type="radio" name="cor" className="sr-only" checked={f.cor === c.id} onChange={() => muda("cor", c.id)} />
                  <span
                    className={cx(
                      "flex min-h-11 items-center gap-2 rounded-full border-2 py-1 pl-1 pr-3 text-sm font-semibold",
                      f.cor === c.id ? "border-tinta" : "border-linha",
                    )}
                  >
                    <span className={cx("h-8 w-8 rounded-full ring-1 ring-tinta/30", corOnda[c.id].faixa)} />
                    {c.nome}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="rotulo">Ícone</span>
            <div className="flex flex-wrap gap-2">
              {icones.map((ic) => (
                <label key={ic} className="cursor-pointer rounded-2xl has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-turquesa">
                  <input type="radio" name="icone" className="sr-only" checked={f.icone === ic} onChange={() => muda("icone", ic)} aria-label={ic} />
                  <span className={cx("flex h-12 w-12 items-center justify-center rounded-2xl border-2", f.icone === ic ? "border-tinta bg-areia" : "border-linha")}>
                    <Icone nome={ic} />
                  </span>
                </label>
              ))}
            </div>
          </div>
        </fieldset>

        <fieldset className={cartao}>
          <legend className="float-left mb-1 w-full text-lg font-bold">Situação</legend>
          <div className="flex flex-wrap gap-2">
            {situacoes.map((s) => (
              <label key={s.id} className="cursor-pointer rounded-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-turquesa">
                <input type="radio" name="situacao" className="sr-only" checked={f.situacao === s.id} onChange={() => muda("situacao", s.id)} />
                <span
                  className={cx(
                    "flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-bold",
                    f.situacao === s.id ? "border-marinho bg-marinho text-white" : "border-linha text-tinta-2",
                  )}
                >
                  {s.rotulo}
                </span>
              </label>
            ))}
          </div>
          {inicial && (
            <p className="text-sm text-tinta-2">
              Esta modalidade tem {inicial.categorias.length} categorias.{" "}
              <Link href={`${base}/categorias/${inicial.slug}`} className="font-bold text-azul hover:underline">
                Gerenciar categorias e vagas
              </Link>
            </p>
          )}
        </fieldset>

        <div className="flex flex-wrap justify-end gap-2">
          <Link href={`${base}/modalidades`} className={botao("fantasma")}>
            Cancelar
          </Link>
          <button type="submit" className={botao("principal")}>
            <Icone nome="check" tamanho={18} /> {inicial ? "Salvar alterações" : "Criar modalidade"}
          </button>
        </div>
      </div>

      <aside className="flex flex-col gap-3 lg:sticky lg:top-8 lg:self-start">
        <span className="text-sm font-bold text-tinta-3">Prévia no site</span>
        <div inert className="pointer-events-none">
          <CardModalidade modalidade={previa} />
        </div>
        <p className="ajuda">É assim que o card aparece na página de modalidades.</p>
      </aside>
    </form>
  );
}
