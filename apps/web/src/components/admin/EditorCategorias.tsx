"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";
import type { Categoria, Modalidade } from "@/lib/tipos";
import { removerCategoria, salvarCategoria } from "@/app/admin/(painel)/acoes-conteudo";
import { MAXIMO_LOTE, nomeDaCopia } from "@/lib/categorias-lote";
import { rotuloFormato, textoIdade } from "@/lib/portal";

const generos: Record<Categoria["genero"], string> = {
  masculino: "Masculino",
  feminino: "Feminino",
  misto: "Misto",
  livre: "Livre",
};

function unidade(m: Modalidade) {
  return m.formato === "dupla" ? "duplas" : m.formato === "equipe" ? "equipes" : "atletas";
}

/** Categorias de uma modalidade: vagas de cada uma (salvas por cartão), remoção e criação. */
export function EditorCategorias({ modalidade: m }: { modalidade: Modalidade }) {
  // "Duplicar" preenche o formulário de nova categoria; o contador remonta o formulário a cada clique.
  const [copia, setCopia] = useState<{ categoria: Categoria; vez: number } | null>(null);
  const totalVagas = m.categorias.reduce((s, c) => s + c.vagas, 0);
  const totalInscritos = m.categorias.reduce((s, c) => s + c.inscritos, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="cartao flex flex-wrap gap-x-6 gap-y-2 p-5 text-sm">
        {m.categorias.length > 0 && (
          <>
            <span>
              <span className="text-tinta-3">Formato </span>
              <strong>{rotuloFormato(m)}</strong>
            </span>
            <span>
              <span className="text-tinta-3">Atletas por inscrição </span>
              <strong>{m.atletasMin === m.atletasMax ? m.atletasMin : `${m.atletasMin} a ${m.atletasMax}`}</strong>
            </span>
          </>
        )}
        <span>
          <span className="text-tinta-3">Vagas contadas em </span>
          <strong>{unidade(m)}</strong>
        </span>
        <span>
          <span className="text-tinta-3">Total </span>
          <strong className="tabular-nums">
            {totalInscritos}/{totalVagas}
          </strong>
        </span>
      </div>

      {m.categorias.length === 0 ? (
        <p className="cartao p-5 text-sm text-tinta-2">Nenhuma categoria ainda. Crie a primeira abaixo.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {m.categorias.map((c) => (
            // A chave muda quando o servidor devolve outras vagas, e o cartão recomeça do valor salvo.
            <li key={`${c.id}-${c.vagas}`}>
              <CartaoCategoria categoria={c} modalidade={m} aoDuplicar={() => setCopia((a) => ({ categoria: c, vez: (a?.vez ?? 0) + 1 }))} />
            </li>
          ))}
        </ul>
      )}

      <NovaCategoria key={copia?.vez ?? 0} modalidade={m} modelo={copia?.categoria} />
    </div>
  );
}

function CartaoCategoria({ categoria: c, modalidade: m, aoDuplicar }: { categoria: Categoria; modalidade: Modalidade; aoDuplicar: () => void }) {
  const [vagas, setVagas] = useState(c.vagas);
  const [salvo, salvar, salvando] = useActionState(salvarCategoria, estadoInicial);
  const [removido, remover, removendo] = useActionState(removerCategoria, estadoInicial);
  // Não dá para ficar com menos vagas do que inscritos (a API também recusa).
  const minimo = Math.max(1, c.inscritos);
  const abaixo = vagas < c.inscritos;
  const alterada = vagas !== c.vagas;
  const promovidos = vagas > c.vagas ? Math.min(Math.max(0, vagas - c.inscritos), c.listaEspera) : 0;
  const pct = c.vagas ? Math.min(100, Math.round((c.inscritos / c.vagas) * 100)) : 0;
  const lotada = c.inscritos >= c.vagas;
  const erro = salvo.erro ?? removido.erro;

  return (
    <article className={cx("flex h-full flex-col gap-4 rounded-2xl border-2 bg-white p-5", alterada ? "border-pink-escuro" : "border-linha")}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col">
          <h3 className="titulo text-2xl leading-tight">{c.nome}</h3>
          <p className="text-sm text-tinta-3">
            {textoIdade(c.faixaEtaria)} · {c.genero === "livre" ? "Gênero livre" : generos[c.genero]}
          </p>
        </div>
        {lotada ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-areia px-2.5 py-1 text-xs font-bold text-tinta-2">
            <Icone nome="parar" tamanho={13} traco={2.2} /> Lotada
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-turquesa-claro px-2.5 py-1 text-xs font-bold text-turquesa-profundo">
            <Icone nome="check" tamanho={13} traco={2.2} /> Com vagas
          </span>
        )}
      </div>

      <form
        action={salvar}
        onSubmit={(e) => {
          if (
            promovidos > 0 &&
            !window.confirm(
              `Aumentar as vagas de ${c.nome} vai promover ${promovidos} ${promovidos === 1 ? "inscrição" : "inscrições"} da lista de espera e enviar e-mail de convocação automaticamente. Deseja continuar?`,
            )
          ) {
            e.preventDefault();
          }
        }}
        className="flex flex-col gap-1.5"
      >
        <input type="hidden" name="id" value={c.id} />
        {promovidos > 0 && <input type="hidden" name="confirmarPromocaoFila" value="sim" />}
        <label htmlFor={`vagas-${c.id}`} className="rotulo">
          Limite de vagas ({unidade(m)})
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label="Diminuir vagas"
            disabled={vagas <= minimo}
            onClick={() => setVagas((v) => Math.max(minimo, v - 1))}
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-marinho/25 text-xl font-bold text-marinho hover:bg-nevoa disabled:opacity-40"
          >
            −
          </button>
          <input
            id={`vagas-${c.id}`}
            name="vagas"
            type="number"
            min={minimo}
            value={vagas}
            onChange={(e) => setVagas(Math.max(1, Math.trunc(Number(e.target.value)) || 1))}
            className={cx("campo w-24 text-center text-lg font-bold tabular-nums", abaixo && "border-pink-escuro")}
            aria-describedby={`ajuda-${c.id}`}
          />
          <button
            type="button"
            aria-label="Aumentar vagas"
            onClick={() => setVagas((v) => v + 1)}
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-marinho/25 text-xl font-bold text-marinho hover:bg-nevoa"
          >
            +
          </button>
          {alterada && (
            <button type="submit" disabled={abaixo || salvando} className={botao("principal", "sm")}>
              <Icone nome="check" tamanho={16} /> {salvando ? "Salvando…" : "Salvar"}
            </button>
          )}
        </div>
        <p id={`ajuda-${c.id}`} className={cx("text-xs", abaixo ? "font-bold text-pink-profundo" : "text-tinta-3")}>
          {abaixo
            ? `Não pode ficar abaixo dos ${c.inscritos} já inscritos.`
            : promovidos > 0
              ? `Ao salvar, ${promovidos} da lista de espera ${promovidos === 1 ? "entra" : "entram"} nas vagas novas.`
              : `${c.inscritos} inscritos · ${Math.max(0, c.vagas - c.inscritos)} livres`}
        </p>
      </form>

      <div className="h-2.5 rounded-full bg-[#efebe5]" role="progressbar" aria-label={`Ocupação de ${c.nome}`} aria-valuemin={0} aria-valuemax={c.vagas} aria-valuenow={c.inscritos}>
        <div className={cx("h-full rounded-full", lotada ? "bg-tinta-3" : pct >= 80 ? "bg-laranja" : "bg-turquesa")} style={{ width: `${pct}%` }} />
      </div>
      {c.listaEspera > 0 && <p className="text-sm text-tinta-2">{c.listaEspera} na lista de espera</p>}

      <p role="status" className={cx("text-sm font-semibold", erro ? "text-pink-profundo" : "text-verde-escuro", !erro && !salvo.mensagem && "sr-only")}>
        {erro ?? salvo.mensagem}
      </p>

      <form
        action={remover}
        onSubmit={(e) => {
          if (!window.confirm(`Remover a categoria ${c.nome}? Isso não pode ser desfeito.`)) e.preventDefault();
        }}
        className="mt-auto flex border-t border-linha pt-4"
      >
        <input type="hidden" name="id" value={c.id} />
        <button type="button" onClick={aoDuplicar} className={botao("fantasma", "sm")} aria-label={`Duplicar ${c.nome}`}>
          <Icone nome="camadas" tamanho={16} /> Duplicar
        </button>
        <button
          type="submit"
          disabled={c.inscritos > 0 || removendo}
          title={c.inscritos > 0 ? "Categorias com inscritos não podem ser removidas" : undefined}
          className={cx(botao("fantasma", "sm"), "ml-auto text-pink-profundo")}
        >
          <Icone nome="lixo" tamanho={16} /> {removendo ? "Removendo…" : "Remover"}
        </button>
      </form>
    </article>
  );
}

function NovaCategoria({ modalidade: m, modelo }: { modalidade: Modalidade; modelo?: Categoria }) {
  const [estado, criar, criando] = useActionState(salvarCategoria, estadoInicial);
  const nomes = useRef<HTMLTextAreaElement>(null);
  // Veio de "Duplicar": leva a pessoa até o formulário, com o nome selecionado para trocar.
  useEffect(() => {
    if (!modelo || !nomes.current) return;
    nomes.current.scrollIntoView({ behavior: "smooth", block: "center" });
    nomes.current.focus();
    nomes.current.select();
  }, [modelo]);
  const v = estado.valores;
  const padrao = (campo: keyof Categoria, reserva?: number | string) => {
    if (v?.[campo] !== undefined) return v[campo];
    const valor = modelo?.[campo];
    return valor === null || valor === undefined ? reserva : String(valor);
  };
  const campo = (id: string, rotulo: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`nc-${id}`} className="rotulo">
        {rotulo}
      </label>
      <input id={`nc-${id}`} name={id} className="campo" {...props} />
    </div>
  );

  return (
    <form action={criar} className="flex flex-col gap-4 rounded-2xl border-2 border-dashed border-borda bg-white p-5">
      <input type="hidden" name="modalidadeId" value={m.id} />
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Icone nome="mais" /> {modelo ? `Nova categoria a partir de ${modelo.nome}` : `Nova categoria em ${m.nome}`}
      </h2>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="nc-nomes" className="rotulo">
          Nome
        </label>
        <textarea
          ref={nomes}
          id="nc-nomes"
          name="nomes"
          rows={3}
          required
          className="campo py-3"
          placeholder={"Ex.: Master 40+\nPara criar várias, escreva uma por linha"}
          defaultValue={v?.nomes ?? (modelo ? nomeDaCopia(modelo.nome) : undefined)}
          aria-describedby="nc-nomes-ajuda"
        />
        <p id="nc-nomes-ajuda" className="ajuda">
          Uma categoria por linha (até {MAXIMO_LOTE}). Todas nascem com os ajustes abaixo; se um nome já existir, nenhuma é criada.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="nc-genero" className="rotulo">
            Gênero
          </label>
          <select id="nc-genero" name="genero" className="campo" defaultValue={padrao("genero", "livre")}>
            {Object.entries(generos).map(([valor, r]) => (
              <option key={valor} value={valor}>
                {r}
              </option>
            ))}
          </select>
        </div>
        {campo("idadeMinima", "Idade mínima", { type: "number", min: 0, max: 120, placeholder: "Sem mínimo", defaultValue: padrao("idadeMinima") })}
        {campo("idadeMaxima", "Idade máxima", { type: "number", min: 0, max: 120, placeholder: "Sem máximo", defaultValue: padrao("idadeMaxima") })}
        {campo("vagas", `Vagas (${unidade(m)})`, { type: "number", min: 1, required: true, defaultValue: padrao("vagas", 16) })}
        {campo("atletasMin", "Mínimo de atletas por inscrição", { type: "number", min: 1, required: true, defaultValue: padrao("atletasMin", m.atletasMin) })}
        {campo("atletasMax", "Máximo de atletas por inscrição", { type: "number", min: 1, required: true, defaultValue: padrao("atletasMax", m.atletasMax) })}
        <button type="submit" disabled={criando} className={cx(botao("secundario"), "self-end xl:col-span-2")}>
          {criando ? "Criando…" : "Criar"}
        </button>
      </div>
      <p className="ajuda">1 atleta: individual. 2: dupla. 3 ou mais: equipe.</p>
      <p role="status" className={cx("text-sm font-semibold", estado.erro ? "text-pink-profundo" : "text-verde-escuro", !estado.erro && !estado.mensagem && "sr-only")}>
        {estado.erro ?? estado.mensagem}
      </p>
    </form>
  );
}
