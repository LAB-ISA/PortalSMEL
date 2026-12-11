"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { inscrever, type EstadoInscricao } from "@/app/(site)/inscricao/acoes";
import { Icone } from "@/components/ui/Icone";
import { aplicarMascaraCpf, aplicarMascaraData, aplicarMascaraTelefone } from "@/lib/conta";
import { botao, cx, statusInscricao } from "@/lib/estilos";
import {
  CAMISETAS,
  formatoDe,
  montarCorpoInscricao,
  rascunhoVazio,
  vagasParaAtletas,
  type AtletaRascunho,
  type RascunhoInscricao,
} from "@/lib/inscricao";
import { hrefModalidade, textoIdade } from "@/lib/portal";
import type { Categoria, Modalidade } from "@/lib/tipos";
import { CapaModalidadeFestival, sombraCartaoFestival } from "./CardModalidadeFestival";
import { LinkConvite } from "./inscricao/LinkConvite";

type Etapa = "voce" | "atletas" | "documentos" | "termo" | "revisao";

export interface DependenteOpcao {
  id: string;
  nome: string;
}

interface Props {
  modalidade: Modalidade;
  categoria: Categoria;
  conta: { nome: string; email: string };
  dependentes: DependenteOpcao[];
  /** Nomes dos tipos de documento que a pessoa já mandou para a conta (aprovados ou em análise). */
  documentosNaConta: string[];
  /** Caminho desta página, para voltar depois do login se a sessão vencer. */
  volta: string;
}

export function FormularioInscricao({ modalidade: m, categoria: c, conta, dependentes, documentosNaConta, volta }: Props) {
  const lotada = c.inscritos >= c.vagas;
  const formato = formatoDe(c.atletasMax);
  const [estado, acao, enviando] = useActionState<EstadoInscricao, FormData>(inscrever, {});
  const [r, setR] = useState<RascunhoInscricao>(rascunhoVazio);
  const [etapaAtual, setEtapaAtual] = useState(0);
  const [erroEtapa, setErroEtapa] = useState("");

  const etapas = useMemo(() => {
    const e: { id: Etapa; rotulo: string }[] = [{ id: "voce", rotulo: "Você" }];
    if (formato !== "individual" || !r.compete) e.push({ id: "atletas", rotulo: formato === "individual" ? "Atleta" : formato === "dupla" ? "Dupla" : "Equipe" });
    e.push({ id: "documentos", rotulo: "Documentos" }, { id: "termo", rotulo: "Termo" }, { id: "revisao", rotulo: "Revisão" });
    return e;
  }, [formato, r.compete]);

  const indice = Math.min(etapaAtual, etapas.length - 1);
  const etapa = etapas[indice].id;
  const cabem = vagasParaAtletas(c, r.compete);
  const nomeDependente = (id: string) => dependentes.find((d) => d.id === id)?.nome ?? "Dependente";

  function mudar(parcial: Partial<RascunhoInscricao>) {
    setR((atual) => ({ ...atual, ...parcial }));
    setErroEtapa("");
  }
  function mudarAtleta(i: number, novo: AtletaRascunho) {
    mudar({ atletas: r.atletas.map((a, j) => (j === i ? novo : a)) });
  }

  /** Confere a etapa antes de seguir; os termos só contam na etapa deles. */
  function conferir(): string {
    if (etapa === "atletas") {
      const teste = montarCorpoInscricao({ ...r, aceiteRegulamento: true, aceiteTermo: true }, c);
      return "erro" in teste ? teste.erro : "";
    }
    if (etapa === "termo" && (!r.aceiteRegulamento || !r.aceiteTermo)) return "Marque o regulamento e o termo para continuar.";
    return "";
  }

  function avancar() {
    const erro = conferir();
    if (erro) {
      setErroEtapa(erro);
      return;
    }
    setEtapaAtual(indice + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (estado.criada) {
    const criada = estado.criada;
    const fila = criada.status === "lista_espera";
    const temMenor = r.atletas.some((a) => a.tipo === "menor");
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 px-4 py-12 text-center">
        <span className="flex h-24 w-24 items-center justify-center rounded-full border-[3px] border-tinta bg-turquesa">
          <Icone nome={fila ? "fila" : "check"} tamanho={48} traco={3} />
        </span>
        <h1 className="titulo text-4xl text-roxo">{fila ? "Você entrou na lista de espera" : "Inscrição feita!"}</h1>
        <p className="text-tinta-2">
          {m.nome} · {c.nome}. Protocolo <strong>{criada.protocolo}</strong>. Situação: <strong>{statusInscricao[criada.status].rotulo}</strong>.
        </p>
        {criada.conviteToken && (
          <div className="w-full rounded-3xl border-2 border-tinta bg-white p-5 text-left shadow-solida-sm">
            <p className="mb-1 font-bold">Agora chame sua {formato === "dupla" ? "dupla" : "equipe"}</p>
            <p className="mb-4 text-sm text-tinta-2">
              Mande este link para quem vai competir com você. Quem abrir cria a conta ali mesmo (ou entra com a que já tem) e já
              cai na {formato === "dupla" ? "dupla" : "equipe"}. O link também fica na página da inscrição.
            </p>
            <LinkConvite token={criada.conviteToken} prova={`${m.nome} · ${c.nome}`} />
          </div>
        )}
        <div className="w-full rounded-3xl bg-areia p-5 text-left">
          <p className="mb-3 text-sm font-bold">Próximos passos</p>
          <ul className="flex flex-col gap-2 text-sm">
            {fila && (
              <li className="flex gap-2">
                <Icone nome="fila" className="shrink-0 text-tinta-2" /> Você é o número {criada.posicaoEspera ?? "?"} da fila. Se abrir vaga,
                avisamos por e-mail e você terá 48 horas para confirmar.
              </li>
            )}
            {temMenor && (
              <li className="flex gap-2">
                <Icone nome="escudo" className="shrink-0 text-laranja-escuro" /> O responsável de cada menor recebeu um e-mail para autorizar
                e enviar os documentos dele.
              </li>
            )}
            {!fila && (
              <li className="flex gap-2">
                <Icone nome="relogio" className="shrink-0 text-roxo" /> Você tem 7 dias para completar a inscrição: equipe, autorizações e
                documentos. Sem isso, a vaga passa para a lista de espera.
              </li>
            )}
            <li className="flex gap-2">
              <Icone nome="documento" className="shrink-0 text-roxo" /> Os documentos que faltam você envia na página da inscrição.
            </li>
          </ul>
        </div>
        <Link href={`/minha-conta/inscricoes/${criada.id}`} className={botao("principal")}>
          Acompanhar inscrição
        </Link>
      </div>
    );
  }

  const erro = erroEtapa || estado.erro;

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-[1fr_320px]">
      <div className="flex min-w-0 flex-col gap-6">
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
          action={acao}
          onSubmit={(e) => {
            // Enter num campo no meio do caminho só avança a etapa.
            if (etapa !== "revisao") {
              e.preventDefault();
              avancar();
            }
          }}
          className="flex flex-col gap-6 rounded-3xl border-2 border-linha bg-white p-5 sm:p-7"
        >
          <input type="hidden" name="rascunho" value={JSON.stringify(r)} />
          <input type="hidden" name="categoria" value={JSON.stringify({ id: c.id, atletasMin: c.atletasMin, atletasMax: c.atletasMax })} />
          <input type="hidden" name="volta" value={volta} />

          {etapa === "voce" && (
            <fieldset className="flex flex-col gap-5">
              <legend className="titulo mb-1 text-3xl text-roxo">Você</legend>
              <p className="-mt-2 text-sm text-tinta-3">
                Inscrição em nome de <strong>{conta.nome}</strong> ({conta.email}). Os dados vêm da sua conta.
              </p>
              <div className="flex flex-col gap-2" role="radiogroup" aria-label="Você vai competir?">
                <Opcao
                  marcado={r.compete}
                  // Na individual, quem compete é o próprio responsável: o passo de atletas some, então não pode sobrar ninguém nele.
                  onChange={() => mudar({ compete: true, ...(formato === "individual" ? { atletas: [] } : {}) })}
                  nome="compete"
                >
                  <strong>Vou competir.</strong>
                  {formato !== "individual" && " Você entra como responsável e recebe o link para chamar o resto ao enviar."}
                </Opcao>
                <Opcao marcado={!r.compete} onChange={() => mudar({ compete: false })} nome="compete">
                  <strong>Só vou inscrever.</strong>{" "}
                  {formato !== "individual"
                    ? "Por exemplo, técnico inscrevendo uma equipe ou responsável por um filho; você recebe o link para chamar os atletas ao enviar."
                    : "Por exemplo, um filho ou uma filha; você cuida da inscrição sem competir."}
                </Opcao>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {r.compete && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="camiseta" className="rotulo">
                      Tamanho da sua camiseta
                    </label>
                    <select id="camiseta" className="campo" value={r.camiseta} onChange={(e) => mudar({ camiseta: e.target.value })}>
                      {CAMISETAS.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                )}
                <Campo id="emerg" rotulo="Contato de emergência (opcional)" valor={r.emergenciaNome} onChange={(v) => mudar({ emergenciaNome: v })} placeholder="Nome" className={r.compete ? "" : "md:col-span-2"} />
                <Campo id="emergtel" rotulo="Telefone de emergência (opcional)" tipo="tel" valor={r.emergenciaTelefone} onChange={(v) => mudar({ emergenciaTelefone: aplicarMascaraTelefone(v) })} maxLength={15} placeholder="(22) 90000-0000" />
              </div>
            </fieldset>
          )}

          {etapa === "atletas" && (
            <fieldset className="flex flex-col gap-5">
              <legend className="titulo mb-1 text-3xl text-roxo">{formato === "individual" ? "Quem vai competir" : formato === "dupla" ? "Sua dupla" : "Sua equipe"}</legend>
              {formato !== "individual" && (
                <div className="-mt-2 flex items-start gap-3 rounded-2xl bg-azul-claro p-4 text-sm text-azul-escuro">
                  <Icone nome="compartilhar" className="mt-0.5 shrink-0" />
                  <p>
                    Ao enviar, você recebe um <strong>link da {formato === "dupla" ? "dupla" : "equipe"}</strong>. Quem abrir cria a conta ali
                    mesmo e já entra. {c.atletasMin === c.atletasMax ? `São ${c.atletasMax} atletas` : `São de ${c.atletasMin} a ${c.atletasMax} atletas`}; aqui
                    você só põe quem não tem conta própria: seus dependentes e menores de idade.
                    {!r.compete && " Se todos os atletas forem maiores de 18 anos, pode seguir em frente e enviar o link para eles."}
                  </p>
                </div>
              )}
              {formato === "equipe" && (
                <Campo id="equipe" rotulo="Nome da equipe" valor={r.nomeEquipe} onChange={(v) => mudar({ nomeEquipe: v })} placeholder="Ex.: Remadores da Vila" />
              )}

              <ul className="flex flex-col gap-3">
                {r.compete && (
                  <li className="flex items-center gap-3 rounded-xl bg-areia px-3 py-2.5 text-sm">
                    <span className="titulo flex h-9 w-9 items-center justify-center rounded-full bg-turquesa" aria-hidden>
                      {conta.nome.charAt(0)}
                    </span>
                    <span className="flex-1 font-semibold">{conta.nome} (você)</span>
                  </li>
                )}
                {r.atletas.map((a, i) => (
                  <li key={i} className="flex flex-col gap-3 rounded-2xl border-2 border-linha p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">{a.tipo === "dependente" ? "Dependente" : "Menor de idade sem conta"}</span>
                      <button
                        type="button"
                        onClick={() => mudar({ atletas: r.atletas.filter((_, j) => j !== i) })}
                        aria-label={`Remover atleta ${i + 1}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-linha text-tinta-2 hover:border-pink-escuro hover:text-pink-escuro"
                      >
                        <Icone nome="lixo" />
                      </button>
                    </div>
                    {a.tipo === "dependente" ? (
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor={`dep-${i}`} className="rotulo">
                            Dependente
                          </label>
                          <select id={`dep-${i}`} className="campo" value={a.dependenteId} onChange={(e) => mudarAtleta(i, { ...a, dependenteId: e.target.value })}>
                            {dependentes.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.nome}
                              </option>
                            ))}
                          </select>
                        </div>
                        <SeletorCamiseta id={`cam-${i}`} valor={a.camiseta} onChange={(v) => mudarAtleta(i, { ...a, camiseta: v })} />
                      </div>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        <Campo id={`mnome-${i}`} rotulo="Nome completo do atleta" valor={a.nome} onChange={(v) => mudarAtleta(i, { ...a, nome: v })} className="md:col-span-2" />
                        <Campo id={`mnasc-${i}`} rotulo="Data de nascimento" valor={a.nascimento} onChange={(v) => mudarAtleta(i, { ...a, nascimento: aplicarMascaraData(v) })} placeholder="dd/mm/aaaa" inputMode="numeric" maxLength={10} />
                        <Campo id={`mcpf-${i}`} rotulo="CPF do atleta" valor={a.cpf} onChange={(v) => mudarAtleta(i, { ...a, cpf: aplicarMascaraCpf(v) })} placeholder="000.000.000-00" inputMode="numeric" maxLength={14} />
                        <Campo id={`mrnome-${i}`} rotulo="Nome do responsável legal" valor={a.responsavelNome} onChange={(v) => mudarAtleta(i, { ...a, responsavelNome: v })} />
                        <Campo
                          id={`mremail-${i}`}
                          rotulo="E-mail do responsável legal"
                          tipo="email"
                          valor={a.responsavelEmail}
                          onChange={(v) => mudarAtleta(i, { ...a, responsavelEmail: v })}
                          ajuda="Recebe o link para autorizar e enviar os documentos."
                        />
                        <SeletorCamiseta id={`mcam-${i}`} valor={a.camiseta} onChange={(v) => mudarAtleta(i, { ...a, camiseta: v })} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>

              {r.atletas.length < cabem && (
                <div className="flex flex-wrap gap-3">
                  {dependentes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => mudar({ atletas: [...r.atletas, { tipo: "dependente", dependenteId: dependentes[0].id, camiseta: "" }] })}
                      className={botao("secundario", "sm")}
                    >
                      <Icone nome="mais" tamanho={16} /> Incluir dependente
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      mudar({
                        atletas: [...r.atletas, { tipo: "menor", nome: "", nascimento: "", cpf: "", responsavelEmail: "", responsavelNome: "", camiseta: "" }],
                      })
                    }
                    className={botao("secundario", "sm")}
                  >
                    <Icone nome="mais" tamanho={16} /> Incluir menor sem conta
                  </button>
                </div>
              )}
              {dependentes.length === 0 && (
                <p className="text-sm text-tinta-3">
                  Para incluir um filho ou uma filha como dependente, cadastre em{" "}
                  <Link href="/minha-conta/dependentes" className="font-semibold text-pink-escuro underline">
                    Minha conta › Dependentes
                  </Link>
                  .
                </p>
              )}
            </fieldset>
          )}

          {etapa === "documentos" && (
            <fieldset className="flex flex-col gap-5">
              <legend className="titulo mb-1 text-3xl text-roxo">Documentos</legend>
              <p className="-mt-2 text-sm text-tinta-3">
                Depois de enviar a inscrição, cada documento que falta é enviado na página dela (foto ou PDF, até 10 MB). Quem entrar pelo
                link envia os próprios; o responsável de um menor envia pelo link de autorização.
              </p>
              <ul className="flex flex-col gap-3">
                {m.documentos.map((d) => {
                  const pronto = r.compete && documentosNaConta.includes(d);
                  return (
                    <li key={d} className="flex items-center justify-between gap-3 rounded-2xl border-2 border-linha p-4">
                      <span className="flex items-center gap-3 font-semibold">
                        <Icone nome="documento" className="shrink-0 text-pink-escuro" />
                        {d}
                      </span>
                      <span className={cx("text-xs font-bold", pronto ? "text-verde-escuro" : "text-tinta-3")}>
                        {pronto ? "Já está na sua conta" : "Enviar depois"}
                      </span>
                    </li>
                  );
                })}
                {m.documentos.length === 0 && <li className="text-sm text-tinta-3">Esta modalidade não pede documentos.</li>}
              </ul>
            </fieldset>
          )}

          {etapa === "termo" && (
            <fieldset className="flex flex-col gap-5">
              <legend className="titulo mb-1 text-3xl text-roxo">Termo de responsabilidade</legend>
              <div className="max-h-56 overflow-y-auto rounded-2xl bg-areia p-4 text-sm leading-relaxed text-tinta-2" tabIndex={0}>
                <p className="mb-2">
                  Declaro que os atletas desta inscrição estão em boas condições de saúde para a prática de {m.nome.toLowerCase()} e que li o
                  regulamento da modalidade. Assumo a responsabilidade pelas informações enviadas e autorizo a organização a usar os dados
                  apenas para a gestão do evento.
                </p>
                <p>Em caso de desistência, comprometo-me a cancelar a inscrição com antecedência para liberar a vaga à lista de espera.</p>
              </div>
              <div className="flex flex-col gap-3">
                <Aceite marcado={r.aceiteRegulamento} onChange={(v) => mudar({ aceiteRegulamento: v })}>
                  Li e aceito o regulamento de {m.nome}.
                </Aceite>
                <Aceite marcado={r.aceiteTermo} onChange={(v) => mudar({ aceiteTermo: v })}>
                  Li e aceito o termo de responsabilidade.
                </Aceite>
                <Aceite marcado={r.aceiteImagem} onChange={(v) => mudar({ aceiteImagem: v })}>
                  Autorizo o uso de imagem na divulgação do evento (opcional).
                </Aceite>
              </div>
            </fieldset>
          )}

          {etapa === "revisao" && (
            <div className="flex flex-col gap-5">
              <h2 className="titulo text-3xl text-roxo">Revise e envie</h2>
              <dl className="grid gap-3 sm:grid-cols-2">
                <Resumo rotulo="Modalidade" valor={`${m.nome} · ${c.nome}`} />
                <Resumo rotulo="Responsável" valor={`${conta.nome}${r.compete ? ` (compete, camiseta ${r.camiseta})` : " (não compete)"}`} />
                {formato === "equipe" && <Resumo rotulo="Equipe" valor={r.nomeEquipe} />}
                {r.atletas.length > 0 && (
                  <Resumo rotulo="Atletas incluídos" valor={r.atletas.map((a) => (a.tipo === "dependente" ? nomeDependente(a.dependenteId) : a.nome)).join(", ")} />
                )}
                {formato !== "individual" && (
                  <Resumo rotulo={r.compete || r.atletas.length > 0 ? "Os outros" : "Atletas"} valor="Entram pelo link, depois de enviar" />
                )}
                <Resumo rotulo="Ao enviar" valor={lotada ? "Lista de espera" : "Vaga reservada por 7 dias"} />
              </dl>
            </div>
          )}

          {erro && (
            <p role="alert" className="flex items-start gap-2 rounded-xl bg-pink-claro p-3 text-sm font-semibold text-pink-profundo">
              <Icone nome="alerta" className="mt-0.5 shrink-0" tamanho={18} />
              {erro}
            </p>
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
            {etapa === "revisao" ? (
              // key diferente: o React monta outro botão. Reaproveitando o "Continuar", ele viraria submit no meio do clique
              // e a inscrição seria enviada sem passar pela revisão.
              <button key="enviar" type="submit" disabled={enviando} className={botao("principal", "lg")}>
                {enviando ? "Enviando…" : lotada ? "Entrar na lista de espera" : "Enviar inscrição"}
              </button>
            ) : (
              <button key="continuar" type="button" onClick={avancar} className={botao("principal", "lg")}>
                Continuar
              </button>
            )}
          </div>
        </form>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
        <ResumoInscricao modalidade={m} categoria={c} formato={formato} lotada={lotada} />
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

function SeletorCamiseta({ id, valor, onChange }: { id: string; valor: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="rotulo">
        Camiseta
      </label>
      <select id={id} className="campo" value={valor} onChange={(e) => onChange(e.target.value)}>
        <option value="">Escolher depois</option>
        {CAMISETAS.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </div>
  );
}

function Opcao({ marcado, onChange, nome, children }: { marcado: boolean; onChange: () => void; nome: string; children: React.ReactNode }) {
  return (
    <label className={cx("flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 text-sm", marcado ? "border-pink-escuro bg-pink-claro/40" : "border-linha")}>
      <input type="radio" name={nome} checked={marcado} onChange={onChange} className="mt-0.5 h-5 w-5 shrink-0 accent-pink-escuro" />
      <span>{children}</span>
    </label>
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

/** Resumo da modalidade e da categoria ao lado do formulário, no mesmo visual dos cartões de modalidade do Festival. */
function ResumoInscricao({
  modalidade: m,
  categoria: c,
  formato,
  lotada,
}: {
  modalidade: Modalidade;
  categoria: Categoria;
  formato: "individual" | "dupla" | "equipe";
  lotada: boolean;
}) {
  const restantes = Math.max(0, c.vagas - c.inscritos);
  const ocupacao = c.vagas ? Math.min(100, Math.round((c.inscritos / c.vagas) * 100)) : 0;
  const unidade = formato === "dupla" ? ["dupla", "duplas"] : formato === "equipe" ? ["equipe", "equipes"] : ["vaga", "vagas"];
  return (
    <section aria-label="Resumo da inscrição" className={cx("flex flex-col overflow-hidden rounded-2xl border border-marinho/5 bg-white", sombraCartaoFestival)}>
      <CapaModalidadeFestival modalidade={m} sizes="320px" proporcao="aspect-[16/9]">
        <span className="absolute bottom-4 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold capitalize text-tinta">
          <Icone nome={formato === "individual" ? "cracha" : "pessoas"} tamanho={13} traco={2.2} />
          {formato}
        </span>
      </CapaModalidadeFestival>
      <div className="flex flex-col gap-4 p-5 pt-9">
        <div className="flex flex-col gap-0.5">
          <p className="titulo text-[1.75rem] leading-tight text-roxo">{m.nome}</p>
          <p className="font-semibold text-tinta">{c.nome}</p>
        </div>
        <ul className="flex flex-col gap-1.5 text-sm text-tinta-2">
          <li className="flex items-center gap-2">
            <Icone nome="calendario" tamanho={16} className="shrink-0 text-pink-escuro" /> {m.data}
          </li>
          <li className="flex items-start gap-2">
            <Icone nome="pino" tamanho={16} className="mt-0.5 shrink-0 text-pink-escuro" /> {m.local}
          </li>
          <li className="flex items-center gap-2">
            <Icone nome="pessoas" tamanho={16} className="shrink-0 text-pink-escuro" /> {textoIdade(c.faixaEtaria)}
          </li>
        </ul>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between text-sm">
            <span className={cx("font-bold", lotada ? "text-tinta-2" : "text-turquesa-escuro")}>
              {lotada ? `Lotada, ${c.listaEspera} na fila` : `${restantes} ${unidade[restantes === 1 ? 0 : 1]} de ${c.vagas}`}
            </span>
            <span className="tabular-nums text-tinta-3">{ocupacao}% ocupado</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[#efebe5]" aria-hidden>
            <div className={cx("h-full rounded-full", ocupacao >= 80 ? "bg-laranja" : "bg-turquesa")} style={{ width: `${ocupacao}%` }} />
          </div>
        </div>
      </div>
    </section>
  );
}
