"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { DocumentoSelo, FormatoSelo } from "@/components/ui/Selos";
import { aplicarMascaraCpf, aplicarMascaraData, aplicarMascaraTelefone } from "@/lib/conta";
import { botao, corOnda, cx } from "@/lib/estilos";
import type { Categoria, Modalidade } from "@/lib/tipos";
import { hrefModalidade } from "@/lib/portal";

type Etapa = "dados" | "responsavel" | "time" | "documentos" | "termo" | "revisao";

interface Props {
  modalidade: Modalidade;
  categoria: Categoria;
  participante: { nome: string; email: string; cpf: string; nascimento: string; telefone: string; cidade: string };
  documentosAprovados: string[];
}

export function FormularioInscricao({ modalidade: m, categoria: c, participante: p, documentosAprovados }: Props) {
  const lotada = c.inscritos >= c.vagas;
  const [menor, setMenor] = useState(false);
  const [etapaAtual, setEtapaAtual] = useState(0);
  const [enviada, setEnviada] = useState(false);

  const [dados, setDados] = useState({ ...p, camiseta: "M", emergenciaNome: "", emergenciaTel: "" });
  const [resp, setResp] = useState({ nome: "", cpf: "", email: "", parentesco: "Mãe" });
  const [nomeEquipe, setNomeEquipe] = useState("");
  const [convites, setConvites] = useState<string[]>(m.formato === "dupla" ? [""] : ["", "", ""]);
  const [arquivos, setArquivos] = useState<Record<string, string>>({});
  const [aceites, setAceites] = useState({ regulamento: false, termo: false, imagem: true });

  const etapas = useMemo(() => {
    const e: { id: Etapa; rotulo: string }[] = [{ id: "dados", rotulo: "Seus dados" }];
    if (menor) e.push({ id: "responsavel", rotulo: "Responsável" });
    if (m.formato !== "individual") e.push({ id: "time", rotulo: m.formato === "dupla" ? "Dupla" : "Equipe" });
    e.push({ id: "documentos", rotulo: "Documentos" }, { id: "termo", rotulo: "Termo" }, { id: "revisao", rotulo: "Revisão" });
    return e;
  }, [menor, m.formato]);

  const indice = Math.min(etapaAtual, etapas.length - 1);
  const etapa = etapas[indice].id;
  const convidados = convites.filter((x) => x.trim()).length;
  const maxConvites = m.atletasMax - 1;
  const minConvites = m.atletasMin - 1;

  const podeAvancar =
    etapa === "termo" ? aceites.regulamento && aceites.termo : etapa === "time" && m.formato === "equipe" ? nomeEquipe.trim().length > 0 : true;

  const statusFinal = lotada
    ? "Lista de espera"
    : menor
      ? "Aguardando autorização"
      : m.formato !== "individual"
        ? "Aguardando " + (m.formato === "dupla" ? "dupla" : "equipe")
        : "Em análise";

  function avancar() {
    if (indice < etapas.length - 1) {
      setEtapaAtual(indice + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      setEnviada(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (enviada) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 px-4 py-12 text-center">
        <span className="flex h-24 w-24 items-center justify-center rounded-full border-[3px] border-tinta bg-turquesa">
          <Icone nome="check" tamanho={48} traco={3} />
        </span>
        <h1 className="titulo text-4xl text-roxo">{lotada ? "Você entrou na lista de espera!" : "Inscrição enviada!"}</h1>
        <p className="text-tinta-2">
          {m.nome} · {c.nome}. Protocolo <strong>FV27-0421</strong>. Enviamos os detalhes para {dados.email}.
        </p>
        <div className="w-full rounded-3xl bg-areia p-5 text-left">
          <p className="mb-3 text-sm font-bold">Próximos passos</p>
          <ul className="flex flex-col gap-2 text-sm">
            {lotada && (
              <li className="flex gap-2">
                <Icone nome="fila" className="shrink-0 text-tinta-2" /> Você é o número {c.listaEspera + 1} da fila. Se abrir vaga, avisamos por e-mail e você terá 48 horas para confirmar.
              </li>
            )}
            {menor && (
              <li className="flex gap-2">
                <Icone nome="escudo" className="shrink-0 text-laranja-escuro" /> {resp.nome || "Seu responsável"} recebeu o link para autorizar a inscrição.
              </li>
            )}
            {m.formato !== "individual" && (
              <li className="flex gap-2">
                <Icone nome="email" className="shrink-0 text-pink-escuro" /> {convidados} convite{convidados === 1 ? "" : "s"} enviado{convidados === 1 ? "" : "s"}. Acompanhe quem aceitou em Minhas inscrições.
              </li>
            )}
            <li className="flex gap-2">
              <Icone nome="documento" className="shrink-0 text-roxo" /> A organização confere os documentos em até 3 dias úteis.
            </li>
          </ul>
        </div>
        <p className="text-sm">
          Situação atual: <strong>{statusFinal}</strong>
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/minha-conta" className={botao("principal")}>
            Acompanhar inscrição
          </Link>
          <Link href="/minha-conta/documentos" className={botao("secundario")}>
            Enviar documentos
          </Link>
        </div>
      </div>
    );
  }

  const cor = corOnda[m.cor];

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-[1fr_320px]">
      <div className="flex min-w-0 flex-col gap-6">
        {/* Etapas: barra compacta no celular, lista completa a partir do tablet */}
        <div className="flex flex-col gap-2 sm:hidden">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-bold text-pink-profundo">{etapas[indice].rotulo}</span>
            <span className="text-tinta-3">
              Etapa {indice + 1} de {etapas.length}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-linha">
            <div className="h-full rounded-full bg-pink-escuro" style={{ width: `${((indice + 1) / etapas.length) * 100}%` }} />
          </div>
        </div>
        <ol aria-label="Etapas da inscrição" className="hidden gap-2 sm:grid" style={{ gridTemplateColumns: `repeat(${etapas.length}, minmax(0, 1fr))` }}>
          {etapas.map((e, i) => (
            <li key={e.id} className="flex flex-col gap-2" aria-current={i === indice ? "step" : undefined}>
              <span className={cx("h-1.5 rounded-full", i < indice ? "bg-tinta" : i === indice ? "bg-pink-escuro" : "bg-linha")} />
              <button
                type="button"
                disabled={i > indice}
                onClick={() => setEtapaAtual(i)}
                className={cx(
                  "flex items-center gap-1.5 text-left text-xs font-semibold disabled:cursor-default",
                  i === indice ? "text-pink-profundo" : i < indice ? "text-tinta hover:underline" : "text-tinta-3",
                )}
              >
                {i < indice && <Icone nome="check" tamanho={14} traco={2.6} />}
                {e.rotulo}
              </button>
            </li>
          ))}
        </ol>

        {lotada && (
          <div className="flex items-start gap-3 rounded-2xl border-2 border-tinta-3 bg-areia p-4 text-sm">
            <Icone nome="fila" className="mt-0.5 shrink-0" />
            <p>
              <strong>Categoria lotada.</strong> Ao concluir, você entra na lista de espera na posição {c.listaEspera + 1}.
            </p>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (podeAvancar) avancar();
          }}
          className="flex flex-col gap-6 rounded-3xl border-2 border-linha bg-white p-5 sm:p-7"
        >
          {etapa === "dados" && (
            <fieldset className="flex flex-col gap-5">
              <legend className="titulo mb-1 text-3xl text-roxo">Seus dados</legend>
              <p className="-mt-2 text-sm text-tinta-3">Trouxemos o que já está na sua conta. Confira antes de seguir.</p>
              <div className="grid gap-4 md:grid-cols-2">
                <Campo id="nome" rotulo="Nome completo" valor={dados.nome} onChange={(v) => setDados({ ...dados, nome: v })} className="md:col-span-2" />
                <Campo id="cpf" rotulo="CPF" valor={dados.cpf} onChange={(v) => setDados({ ...dados, cpf: aplicarMascaraCpf(v) })} inputMode="numeric" maxLength={14} placeholder="000.000.000-00" />
                <Campo id="nasc" rotulo="Data de nascimento" valor={menor ? "02/08/2010" : dados.nascimento} onChange={(v) => setDados({ ...dados, nascimento: aplicarMascaraData(v) })} inputMode="numeric" maxLength={10} placeholder="dd/mm/aaaa" />
                <Campo id="email" rotulo="E-mail" tipo="email" valor={dados.email} onChange={(v) => setDados({ ...dados, email: v })} />
                <Campo id="tel" rotulo="Celular com DDD" tipo="tel" valor={dados.telefone} onChange={(v) => setDados({ ...dados, telefone: aplicarMascaraTelefone(v) })} maxLength={15} />
                <Campo id="cidade" rotulo="Cidade" valor={dados.cidade} onChange={(v) => setDados({ ...dados, cidade: v })} />
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="camiseta" className="rotulo">
                    Tamanho da camiseta
                  </label>
                  <select id="camiseta" className="campo" value={dados.camiseta} onChange={(e) => setDados({ ...dados, camiseta: e.target.value })}>
                    {["PP", "P", "M", "G", "GG", "XG"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <Campo id="emerg" rotulo="Contato de emergência" valor={dados.emergenciaNome} onChange={(v) => setDados({ ...dados, emergenciaNome: v })} placeholder="Nome" />
                <Campo id="emergtel" rotulo="Telefone de emergência" tipo="tel" valor={dados.emergenciaTel} onChange={(v) => setDados({ ...dados, emergenciaTel: aplicarMascaraTelefone(v) })} maxLength={15} placeholder="(22) 90000-0000" />
              </div>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-dashed border-laranja bg-laranja-claro p-4 text-sm text-laranja-profundo">
                <input type="checkbox" checked={menor} onChange={(e) => setMenor(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-pink-escuro" />
                <span>
                  <strong>Simular atleta menor de idade.</strong> Só para o protótipo: mostra a etapa de autorização do responsável, que no
                  sistema real aparece sozinha pela data de nascimento.
                </span>
              </label>
            </fieldset>
          )}

          {etapa === "responsavel" && (
            <fieldset className="flex flex-col gap-5">
              <legend className="titulo mb-1 text-3xl text-roxo">Responsável legal</legend>
              <div className="-mt-2 flex items-start gap-3 rounded-2xl bg-laranja-claro p-4 text-sm text-laranja-profundo">
                <Icone nome="escudo" className="mt-0.5 shrink-0" />
                <p>Como você tem menos de 18 anos, seu responsável recebe um link por e-mail para autorizar. A inscrição só é confirmada depois disso.</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <Campo id="rnome" rotulo="Nome do responsável" valor={resp.nome} onChange={(v) => setResp({ ...resp, nome: v })} className="md:col-span-2" />
                <Campo id="rcpf" rotulo="CPF do responsável" valor={resp.cpf} onChange={(v) => setResp({ ...resp, cpf: aplicarMascaraCpf(v) })} inputMode="numeric" maxLength={14} placeholder="000.000.000-00" />
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="rpar" className="rotulo">
                    Parentesco
                  </label>
                  <select id="rpar" className="campo" value={resp.parentesco} onChange={(e) => setResp({ ...resp, parentesco: e.target.value })}>
                    <option>Mãe</option>
                    <option>Pai</option>
                    <option>Responsável legal</option>
                  </select>
                </div>
                <Campo id="remail" rotulo="E-mail do responsável" tipo="email" valor={resp.email} onChange={(v) => setResp({ ...resp, email: v })} className="md:col-span-2" ajuda="O link de autorização vai para este e-mail." />
              </div>
            </fieldset>
          )}

          {etapa === "time" && (
            <fieldset className="flex flex-col gap-5">
              <legend className="titulo mb-1 text-3xl text-roxo">{m.formato === "dupla" ? "Sua dupla" : "Sua equipe"}</legend>
              <p className="-mt-2 text-sm text-tinta-3">
                {m.formato === "dupla"
                  ? "Convide seu parceiro ou parceira. A pessoa recebe um link, entra com o login dela e aceita."
                  : `Você é o capitão. Convide de ${minConvites} a ${maxConvites} colegas; cada um aceita com o próprio login.`}
              </p>
              {m.formato === "equipe" && (
                <Campo id="equipe" rotulo="Nome da equipe" valor={nomeEquipe} onChange={setNomeEquipe} placeholder="Ex.: Remadores da Vila" />
              )}
              <div className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between">
                  <span className="rotulo">Convites por e-mail</span>
                  <span className={cx("text-sm font-bold tabular-nums", convidados + 1 >= m.atletasMin ? "text-turquesa-escuro" : "text-laranja-escuro")}>
                    {convidados + 1} de {m.atletasMin === m.atletasMax ? m.atletasMax : `${m.atletasMin}–${m.atletasMax}`} atletas
                  </span>
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-areia px-3 py-2.5 text-sm">
                  <span className="titulo flex h-9 w-9 items-center justify-center rounded-full bg-turquesa">M</span>
                  <span className="flex-1 font-semibold">Você ({m.formato === "dupla" ? "responsável" : "capitão"})</span>
                  <span className="text-xs font-bold text-turquesa-profundo">Confirmado</span>
                </div>
                {convites.map((v, i) => (
                  <div key={i} className="flex gap-2">
                    <label htmlFor={`conv-${i}`} className="sr-only">
                      E-mail do atleta {i + 2}
                    </label>
                    <input
                      id={`conv-${i}`}
                      type="email"
                      value={v}
                      onChange={(e) => setConvites(convites.map((x, j) => (j === i ? e.target.value : x)))}
                      placeholder={`E-mail do atleta ${i + 2}`}
                      className="campo"
                    />
                    {convites.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setConvites(convites.filter((_, j) => j !== i))}
                        aria-label={`Remover convite ${i + 2}`}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-linha text-tinta-2 hover:border-pink-escuro hover:text-pink-escuro"
                      >
                        <Icone nome="lixo" />
                      </button>
                    )}
                  </div>
                ))}
                {convites.length < maxConvites && (
                  <button type="button" onClick={() => setConvites([...convites, ""])} className="inline-flex min-h-11 items-center gap-2 self-start font-bold text-pink-escuro hover:underline">
                    <Icone nome="mais" /> Adicionar atleta
                  </button>
                )}
                {m.formato === "equipe" && convidados + 1 < m.atletasMin && (
                  <p className="flex items-start gap-2 rounded-xl bg-amarelo-claro p-3 text-sm text-amarelo-profundo">
                    <Icone nome="alerta" className="mt-0.5 shrink-0" tamanho={18} />
                    Pode seguir assim e convidar o resto depois. A inscrição fica como “Aguardando equipe” até completar {m.atletasMin} atletas.
                  </p>
                )}
              </div>
            </fieldset>
          )}

          {etapa === "documentos" && (
            <fieldset className="flex flex-col gap-5">
              <legend className="titulo mb-1 text-3xl text-roxo">Documentos</legend>
              <p className="-mt-2 text-sm text-tinta-3">Foto ou PDF, até 10 MB. Se preferir, envie depois pela página Documentos.</p>
              <ul className="flex flex-col gap-3">
                {(menor ? [...m.documentos, "Autorização do responsável"] : m.documentos).map((d) => {
                  const aprovado = documentosAprovados.includes(d);
                  const arquivo = arquivos[d];
                  const auto = d === "Autorização do responsável";
                  return (
                    <li key={d} className="flex flex-col gap-3 rounded-2xl border-2 border-linha p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-3">
                        <Icone nome="documento" className="mt-0.5 shrink-0 text-pink-escuro" />
                        <div className="flex flex-col gap-1">
                          <span className="font-semibold">{d}</span>
                          {aprovado ? (
                            <span className="text-xs text-tinta-3">Já está na sua conta</span>
                          ) : auto ? (
                            <span className="text-xs text-tinta-3">Preenchida online pelo responsável</span>
                          ) : arquivo ? (
                            <span className="text-xs text-tinta-3">{arquivo}</span>
                          ) : null}
                        </div>
                      </div>
                      {aprovado ? (
                        <DocumentoSelo status="aprovado" />
                      ) : auto ? (
                        <DocumentoSelo status="pendente" />
                      ) : (
                        <label className={cx(botao(arquivo ? "secundario" : "principal", "sm"), "cursor-pointer")}>
                          <Icone nome="upload" tamanho={16} /> {arquivo ? "Trocar arquivo" : "Enviar arquivo"}
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) setArquivos({ ...arquivos, [d]: f.name });
                            }}
                          />
                        </label>
                      )}
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          )}

          {etapa === "termo" && (
            <fieldset className="flex flex-col gap-5">
              <legend className="titulo mb-1 text-3xl text-roxo">Termo de responsabilidade</legend>
              <div className="max-h-56 overflow-y-auto rounded-2xl bg-areia p-4 text-sm leading-relaxed text-tinta-2" tabIndex={0}>
                <p className="mb-2">
                  Declaro estar em boas condições de saúde para a prática de {m.nome.toLowerCase()} e que li o regulamento da modalidade. Assumo
                  a responsabilidade pelas informações enviadas e autorizo a organização a usar meus dados apenas para a gestão do evento.
                </p>
                <p className="mb-2">
                  Texto fictício: o termo definitivo será definido pela organização do Festival de Verão e pela Prefeitura de Saquarema.
                </p>
                <p>Em caso de desistência, comprometo-me a avisar com antecedência para liberar a vaga à lista de espera.</p>
              </div>
              <div className="flex flex-col gap-3">
                <Aceite marcado={aceites.regulamento} onChange={(v) => setAceites({ ...aceites, regulamento: v })}>
                  Li e aceito o regulamento de {m.nome}.
                </Aceite>
                <Aceite marcado={aceites.termo} onChange={(v) => setAceites({ ...aceites, termo: v })}>
                  Li e aceito o termo de responsabilidade.
                </Aceite>
                <Aceite marcado={aceites.imagem} onChange={(v) => setAceites({ ...aceites, imagem: v })}>
                  Autorizo o uso da minha imagem na divulgação do festival (opcional).
                </Aceite>
              </div>
              {!podeAvancar && <p className="text-sm font-semibold text-pink-profundo">Marque o regulamento e o termo para continuar.</p>}
            </fieldset>
          )}

          {etapa === "revisao" && (
            <div className="flex flex-col gap-5">
              <h2 className="titulo text-3xl text-roxo">Revise e envie</h2>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Resumo rotulo="Modalidade" valor={`${m.nome} · ${c.nome}`} />
                <Resumo rotulo="Atleta" valor={dados.nome} />
                <Resumo rotulo="E-mail" valor={dados.email} />
                <Resumo rotulo="Camiseta" valor={dados.camiseta} />
                {menor && <Resumo rotulo="Responsável" valor={resp.nome || "Não informado"} />}
                {m.formato !== "individual" && (
                  <Resumo
                    rotulo={m.formato === "dupla" ? "Dupla" : "Equipe"}
                    valor={`${m.formato === "equipe" ? nomeEquipe + " · " : ""}${convidados} convite${convidados === 1 ? "" : "s"}`}
                  />
                )}
                <Resumo rotulo="Documentos anexados" valor={`${Object.keys(arquivos).length + documentosAprovados.filter((d) => m.documentos.includes(d)).length} de ${m.documentos.length}`} />
                <Resumo rotulo="Situação ao enviar" valor={statusFinal} />
              </dl>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-linha pt-5 sm:flex-row sm:justify-between">
            {indice > 0 ? (
              <button type="button" onClick={() => setEtapaAtual(indice - 1)} className={botao("secundario")}>
                Voltar
              </button>
            ) : (
              <Link href={hrefModalidade(m)} className={botao("fantasma")}>
                Cancelar
              </Link>
            )}
            <button type="submit" disabled={!podeAvancar} className={botao("principal", "lg")}>
              {etapa === "revisao" ? (lotada ? "Entrar na lista de espera" : "Enviar inscrição") : "Continuar"}
            </button>
          </div>
        </form>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
        <div className="overflow-hidden rounded-3xl border-2 border-tinta bg-white shadow-solida-sm">
          <div className={cx("flex items-center justify-between gap-2 border-b-2 border-tinta px-5 py-4", cor.faixa, m.cor === "roxo" ? "text-white" : "text-tinta")}>
            <span className="titulo text-2xl">{m.nome}</span>
            <FormatoSelo formato={m.formato} />
          </div>
          <dl className="flex flex-col gap-2 p-5 text-sm">
            <Linha rotulo="Categoria" valor={c.nome} />
            <Linha rotulo="Data" valor={m.data} />
            <Linha rotulo="Local" valor={m.local} />
            <Linha rotulo="Vagas" valor={lotada ? `Lotada (${c.listaEspera} na fila)` : `${c.vagas - c.inscritos} de ${c.vagas}`} />
          </dl>
        </div>
        <p className="px-1 text-xs text-tinta-3">Protótipo: nada é gravado. Os campos servem para avaliar o fluxo.</p>
      </aside>
    </div>
  );
}

function Campo({
  id,
  rotulo,
  valor,
  onChange,
  tipo = "text",
  className,
  placeholder,
  ajuda,
  inputMode,
  maxLength,
}: {
  id: string;
  rotulo: string;
  valor: string;
  onChange: (v: string) => void;
  tipo?: string;
  className?: string;
  placeholder?: string;
  ajuda?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  maxLength?: number;
}) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <input id={id} type={tipo} value={valor} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} inputMode={inputMode} maxLength={maxLength} className="campo" />
      {ajuda && <span className="ajuda">{ajuda}</span>}
    </div>
  );
}

function Aceite({ marcado, onChange, children }: { marcado: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" checked={marcado} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-pink-escuro" />
      <span>{children}</span>
    </label>
  );
}

function Resumo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl bg-areia p-4">
      <dt className="text-xs font-semibold text-tinta-3">{rotulo}</dt>
      <dd className="font-bold">{valor}</dd>
    </div>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-tinta-3">{rotulo}</dt>
      <dd className="text-right font-semibold">{valor}</dd>
    </div>
  );
}
