"use client";

import {
  FORMATOS_CHAVEAMENTO,
  ROTULO_FORMATO_CHAVEAMENTO,
  montarChave,
  partidasDoParticipante,
  validarConfigSorteio,
  type ChaveamentoAdmin,
  type FormatoChaveamento,
  type ParticipanteChaveAdmin,
  type PartidaChave,
  type Placar,
} from "@festival-de-verao/shared-types";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  adicionarParticipanteChave,
  atualizarParticipanteChave,
  removerParticipanteChave,
  salvarAgendaChave,
  salvarPlacarChave,
  sortearChave,
  substituirParticipanteChave,
  type ResultadoAcaoChave,
} from "@/app/admin/(painel)/acoes-chaveamento";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { VisaoChave } from "./VisaoChave";

interface Props {
  inicial: ChaveamentoAdmin;
  /** Endereço do modo telão desta categoria. */
  telao: string;
  /** Endereço do check-in do evento. */
  checkin: string;
  /** Endereço da tela de resultados do evento. */
  resultados: string;
}

type Aviso = { tipo: "ok" | "erro"; texto: string } | null;

/**
 * Painel do chaveamento de uma categoria: quem entra no sorteio (vem do check-in ou é cadastrado à mão), cabeças de
 * chave, sorteio, lista de espera, substituição de desistentes e placares. As regras (o que trava e quando) são da API;
 * a tela só esconde o que não vale no momento.
 */
export function GestaoChaveamento({ inicial, telao, checkin, resultados }: Props) {
  const [c, setC] = useState(inicial);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [ocupado, iniciar] = useTransition();
  const [formato, setFormato] = useState<FormatoChaveamento>(inicial.formato);
  const [grupos, setGrupos] = useState(inicial.grupos ?? 2);
  const [classificados, setClassificados] = useState(inicial.classificados ?? 2);
  const [novoNome, setNovoNome] = useState("");
  const [sai, setSai] = useState("");
  const [entra, setEntra] = useState("");

  const nomes = useMemo(() => Object.fromEntries(c.participantes.map((p) => [p.id, p.nome])), [c.participantes]);
  const chave = useMemo(() => (c.estrutura ? montarChave(c.estrutura, c.placares, nomes) : null), [c.estrutura, c.placares, nomes]);
  const noSorteio = c.participantes.filter((p) => p.situacao === "NO_SORTEIO");
  const espera = c.participantes.filter((p) => p.situacao === "ESPERA");
  const desistentes = c.participantes.filter((p) => p.situacao === "DESISTENTE");
  const sorteado = !!c.estrutura;
  const config = { formato, grupos, classificados };
  const errosConfig = validarConfigSorteio(noSorteio.length, config);
  const podeSair = chave ? c.participantes.filter((p) => p.naChave && !partidasDoParticipante(chave, p.id).some((x) => x.placar)) : [];

  function executar(acao: () => Promise<ResultadoAcaoChave>, depois?: () => void) {
    iniciar(async () => {
      const r = await acao();
      if (!r.ok || !r.chave) {
        setAviso({ tipo: "erro", texto: r.erro ?? "Não deu para salvar. Tente de novo." });
        return;
      }
      setC(r.chave);
      setAviso({ tipo: "ok", texto: r.mensagem ?? "Feito." });
      depois?.();
    });
  }

  async function salvarParcial(partidaId: string, placar: Placar): Promise<boolean> {
    const r = await salvarPlacarChave(c.categoriaId, partidaId, placar);
    if (!r.ok || !r.chave) {
      setAviso({ tipo: "erro", texto: r.erro ?? "Não deu para atualizar o placar. Tente de novo." });
      return false;
    }
    setC(r.chave);
    setAviso((atual) => (atual?.tipo === "erro" ? null : atual));
    return true;
  }

  function sortearAgora() {
    if (sorteado && !window.confirm("Refazer o sorteio? A chave atual será descartada e todos serão sorteados de novo.")) return;
    executar(() => sortearChave(c.categoriaId, config));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cx("rounded-full px-3 py-1 text-sm font-bold", situacaoSelo(c).classe)}>{situacaoSelo(c).rotulo}</span>
        {sorteado && <span className="text-sm text-tinta-2">{ROTULO_FORMATO_CHAVEAMENTO[c.estrutura!.formato]}</span>}
        <span className="flex-1" />
        <Link href={telao} target="_blank" className={botao("principal", "sm")}>
          <Icone nome="olho" tamanho={18} /> Abrir modo telão
        </Link>
      </div>

      {aviso && (
        <p
          role={aviso.tipo === "erro" ? "alert" : "status"}
          className={cx(
            "flex items-start gap-2 rounded-xl border-2 p-3 text-sm font-semibold",
            aviso.tipo === "erro" ? "border-pink-escuro bg-pink-claro text-pink-profundo" : "border-turquesa bg-turquesa-claro text-turquesa-profundo",
          )}
        >
          <Icone nome={aviso.tipo === "erro" ? "alerta" : "check"} /> {aviso.texto}
        </p>
      )}

      {sorteado && !c.travado && (c.pendencias.entram > 0 || c.pendencias.saem > 0) && (
        <p className="flex items-start gap-2 rounded-xl border-2 border-amarelo bg-amarelo-claro p-3 text-sm font-semibold text-amarelo-profundo">
          <Icone nome="alerta" />
          A lista mudou depois do sorteio ({c.pendencias.entram} para entrar, {c.pendencias.saem} para sair). Refaça o sorteio para valer.
        </p>
      )}

      {/* Sorteio */}
      <section aria-labelledby="titulo-sorteio" className="cartao flex flex-col gap-4 p-4 sm:p-5">
        <h2 id="titulo-sorteio" className="text-lg font-bold text-marinho">
          Sorteio
        </h2>
        {c.travado ? (
          <p className="text-sm text-tinta-2">
            A chave travou com o primeiro placar: o sorteio não pode mais ser refeito e ninguém novo entra. Quem desistir antes de jogar pode ser substituído
            por alguém da lista de espera.
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="chave-formato" className="rotulo">
                  Formato
                </label>
                <select id="chave-formato" className="campo" value={formato} onChange={(e) => setFormato(e.target.value as FormatoChaveamento)}>
                  {FORMATOS_CHAVEAMENTO.map((f) => (
                    <option key={f} value={f}>
                      {ROTULO_FORMATO_CHAVEAMENTO[f]}
                    </option>
                  ))}
                </select>
              </div>
              {formato === "GRUPOS_MATA_MATA" && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="chave-grupos" className="rotulo">
                      Grupos
                    </label>
                    <input id="chave-grupos" type="number" min={2} max={26} className="campo" value={grupos} onChange={(e) => setGrupos(Number(e.target.value))} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="chave-classificados" className="rotulo">
                      Passam de cada grupo
                    </label>
                    <input
                      id="chave-classificados"
                      type="number"
                      min={1}
                      max={16}
                      className="campo"
                      value={classificados}
                      onChange={(e) => setClassificados(Number(e.target.value))}
                    />
                  </div>
                </>
              )}
            </div>
            <p className="text-sm text-tinta-2">
              {noSorteio.length} {noSorteio.length === 1 ? "participante" : "participantes"} no sorteio
              {noSorteio.some((p) => p.cabecaDeChave) && `, ${noSorteio.filter((p) => p.cabecaDeChave).length} cabeças de chave`}. Sem cabeças de chave, o
              sorteio é todo aleatório.
            </p>
            {errosConfig.length > 0 && (
              <ul className="list-disc pl-5 text-sm text-pink-profundo">
                {errosConfig.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
            <div>
              <button type="button" className={botao(sorteado ? "secundario" : "chamada")} disabled={ocupado || errosConfig.length > 0} onClick={sortearAgora}>
                <Icone nome="chave" tamanho={18} /> {sorteado ? "Refazer sorteio" : "Fazer o sorteio"}
              </button>
            </div>
          </>
        )}
      </section>

      {/* Participantes */}
      <section aria-labelledby="titulo-participantes" className="cartao flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titulo-participantes" className="text-lg font-bold text-marinho">
            Participantes
          </h2>
          <Link href={checkin} className="text-sm font-semibold text-azul hover:underline">
            Ir para o check-in
          </Link>
        </div>
        <p className="text-sm text-tinta-2">
          Quem faz o check-in entra aqui sozinho: antes do sorteio, direto no sorteio; depois dele, na lista de espera.
        </p>

        <ListaParticipantes
          titulo={sorteado ? "Na chave e no sorteio" : "No sorteio"}
          vazio="Ninguém ainda. Faça o check-in ou cadastre abaixo."
          itens={noSorteio}
          render={(p) => (
            <>
              {sorteado && !p.naChave && <Selo classe="bg-amarelo-claro text-amarelo-profundo">Entra ao refazer o sorteio</Selo>}
              {p.semCheckin && <Selo classe="bg-pink-claro text-pink-profundo">Check-in desfeito</Selo>}
              <label className={cx("flex min-h-10 items-center gap-2 text-sm font-semibold", c.travado && "opacity-60")}>
                <input
                  type="checkbox"
                  className="size-5 accent-marinho"
                  checked={p.cabecaDeChave}
                  disabled={ocupado || c.travado}
                  onChange={(e) => executar(() => atualizarParticipanteChave(p.id, { cabecaDeChave: e.target.checked }))}
                />
                Cabeça de chave
              </label>
              {!c.travado && (
                <button
                  type="button"
                  className={botao("fantasma", "sm")}
                  disabled={ocupado}
                  onClick={() => executar(() => atualizarParticipanteChave(p.id, { situacao: "ESPERA" }))}
                >
                  Tirar do sorteio
                </button>
              )}
            </>
          )}
        />

        <ListaParticipantes
          titulo="Lista de espera"
          vazio="Ninguém na lista de espera."
          itens={espera}
          render={(p) => (
            <>
              {p.naChave && <Selo classe="bg-amarelo-claro text-amarelo-profundo">Sai ao refazer o sorteio</Selo>}
              {!c.travado && (
                <button
                  type="button"
                  className={botao("secundario", "sm")}
                  disabled={ocupado || p.semCheckin}
                  onClick={() => executar(() => atualizarParticipanteChave(p.id, { situacao: "NO_SORTEIO" }))}
                >
                  <Icone nome="mais" tamanho={16} /> Incluir no sorteio
                </button>
              )}
              {!p.inscricaoId && !p.naChave && (
                <button type="button" className={botao("fantasma", "sm")} disabled={ocupado} onClick={() => executar(() => removerParticipanteChave(p.id))}>
                  <Icone nome="lixo" tamanho={16} /> Apagar
                </button>
              )}
            </>
          )}
        />

        {desistentes.length > 0 && (
          <ListaParticipantes
            titulo="Desistentes"
            vazio=""
            itens={desistentes}
            render={(p) => <span className="text-sm text-tinta-2">{p.substituto ? `Substituído por ${p.substituto}` : "Substituído"}</span>}
          />
        )}

        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            executar(() => adicionarParticipanteChave(c.categoriaId, novoNome), () => setNovoNome(""));
          }}
        >
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="chave-novo" className="rotulo">
              Cadastrar participante sem inscrição
            </label>
            <input id="chave-novo" className="campo" maxLength={200} value={novoNome} onChange={(e) => setNovoNome(e.target.value)} placeholder="Nome do atleta ou da equipe" />
          </div>
          <button type="submit" className={botao("secundario")} disabled={ocupado || !novoNome.trim()}>
            Cadastrar
          </button>
        </form>
        {sorteado && <p className="text-xs text-tinta-3">Cadastrado depois do sorteio vai para a lista de espera.</p>}
      </section>

      {/* Substituição */}
      {sorteado && (
        <section aria-labelledby="titulo-substituir" className="cartao flex flex-col gap-4 p-4 sm:p-5">
          <h2 id="titulo-substituir" className="text-lg font-bold text-marinho">
            Substituir desistente
          </h2>
          <p className="text-sm text-tinta-2">Vale para quem ainda não jogou. Quem entra fica com a vaga e os jogos de quem saiu.</p>
          {espera.filter((p) => !p.semCheckin).length === 0 ? (
            <p className="text-sm text-tinta-3">Para substituir, alguém precisa estar na lista de espera.</p>
          ) : (
            <form
              className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                if (!sai || !entra) return;
                executar(
                  () => substituirParticipanteChave(c.categoriaId, sai, entra),
                  () => {
                    setSai("");
                    setEntra("");
                  },
                );
              }}
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="chave-sai" className="rotulo">
                  Quem desistiu
                </label>
                <select id="chave-sai" className="campo" value={sai} onChange={(e) => setSai(e.target.value)}>
                  <option value="">Escolha</option>
                  {podeSair.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="chave-entra" className="rotulo">
                  Quem entra (lista de espera)
                </label>
                <select id="chave-entra" className="campo" value={entra} onChange={(e) => setEntra(e.target.value)}>
                  <option value="">Escolha</option>
                  {espera
                    .filter((p) => !p.semCheckin)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                </select>
              </div>
              <button type="submit" className={botao("principal")} disabled={ocupado || !sai || !entra}>
                Substituir
              </button>
            </form>
          )}
        </section>
      )}

      {/* Chave */}
      {chave ? (
        <section aria-labelledby="titulo-chave" className="flex flex-col gap-3">
          <h2 id="titulo-chave" className="text-xl font-bold text-marinho">
            Chave e placares
          </h2>
          <p className="text-sm text-tinta-2">Marque a hora e a quadra de cada partida: o atleta vê em &ldquo;Minha chave&rdquo; na conta dele, e o público no placar ao vivo da página do evento. O primeiro placar trava a chave. Quem vence avança sozinho; no mata-mata, empate pede o placar do desempate. Cada placar
            vai sozinho para os <Link href={resultados} className="font-semibold text-azul hover:underline">resultados</Link> da categoria, que você publica por lá.</p>
          <VisaoChave
            chave={chave}
            agenda={c.agenda}
            acaoPartida={(p) => (
              <>
                <EditorAgenda
                  key={`ag-${p.id}-${JSON.stringify(c.agenda[p.id] ?? null)}`}
                  p={p}
                  atual={c.agenda[p.id]}
                  ocupado={ocupado}
                  salvar={(ag) => executar(() => salvarAgendaChave(c.categoriaId, p.id, ag))}
                />
                <EditorPlacar
                  key={p.id}
                  p={p}
                  ocupado={ocupado}
                  salvar={(pl, depois) => executar(() => salvarPlacarChave(c.categoriaId, p.id, pl), depois)}
                  salvarParcial={(pl) => salvarParcial(p.id, pl)}
                />
              </>
            )}
          />
        </section>
      ) : (
        <p className="cartao p-4 text-sm text-tinta-2">A chave aparece aqui depois do sorteio.</p>
      )}
    </div>
  );
}

function situacaoSelo(c: ChaveamentoAdmin): { rotulo: string; classe: string } {
  if (!c.estrutura) return { rotulo: "Sem sorteio", classe: "bg-nevoa text-tinta-3" };
  if (!c.travado) return { rotulo: c.sorteios > 1 ? "Sorteio refeito" : "Sorteado", classe: "bg-azul-claro text-azul-escuro" };
  return { rotulo: "Em andamento · travado", classe: "bg-amarelo-claro text-amarelo-profundo" };
}

function Selo({ classe, children }: { classe: string; children: React.ReactNode }) {
  return <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-bold", classe)}>{children}</span>;
}

function ListaParticipantes({
  titulo,
  vazio,
  itens,
  render,
}: {
  titulo: string;
  vazio: string;
  itens: ParticipanteChaveAdmin[];
  render: (p: ParticipanteChaveAdmin) => React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-bold text-tinta-2">
        {titulo} ({itens.length})
      </h3>
      {itens.length === 0 ? (
        vazio && <p className="text-sm text-tinta-3">{vazio}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-marinho/10 rounded-xl border border-marinho/15">
          {itens.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{p.nome}</span>
                <span className="text-xs text-tinta-3">{p.protocolo ?? "Cadastrado no painel"}</span>
              </span>
              {render(p)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Hora e quadra de uma partida no painel. Aparecem na "Minha chave" do atleta, no placar ao vivo e no telão. */
function EditorAgenda({
  p,
  atual,
  ocupado,
  salvar,
}: {
  p: PartidaChave;
  atual: { horario: string | null; quadra: string | null } | undefined;
  ocupado: boolean;
  salvar: (agenda: { horario: string; quadra: string }) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [horario, setHorario] = useState(atual?.horario ?? "");
  const [quadra, setQuadra] = useState(atual?.quadra ?? "");
  if (p.situacao === "folga") return null;
  if (!aberto) {
    return (
      <button type="button" className={cx(botao("fantasma", "sm"), "mt-1 self-start")} onClick={() => setAberto(true)}>
        <Icone nome="relogio" tamanho={16} /> {atual?.horario || atual?.quadra ? "Mudar hora e quadra" : "Hora e quadra"}
      </button>
    );
  }
  return (
    <form
      className="mt-2 flex flex-col gap-2 border-t border-marinho/10 pt-2"
      onSubmit={(e) => {
        e.preventDefault();
        salvar({ horario, quadra });
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label={`Horário de ${p.rotulo}`} className="campo w-28" placeholder="9h30" maxLength={20} value={horario} onChange={(e) => setHorario(e.target.value)} />
        <input aria-label={`Quadra de ${p.rotulo}`} className="campo min-w-0 flex-1" placeholder="Quadra 2" maxLength={60} value={quadra} onChange={(e) => setQuadra(e.target.value)} />
      </div>
      <p className="text-xs text-tinta-3">Deixe os dois vazios para tirar.</p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={botao("principal", "sm")} disabled={ocupado}>
          Salvar
        </button>
        <button type="button" className={botao("fantasma", "sm")} onClick={() => setAberto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/** Placar de uma partida no painel: auto-save com debounce (~500ms) e botões +/- ao vivo, além de finalizar/corrigir. */
function EditorPlacar({
  p,
  ocupado,
  salvar,
  salvarParcial,
}: {
  p: PartidaChave;
  ocupado: boolean;
  salvar: (placar: Placar | null, depois?: () => void) => void;
  salvarParcial: (placar: Placar) => Promise<boolean>;
}) {
  const [aberto, setAberto] = useState(p.situacao === "em_andamento");
  const [a, setA] = useState(p.placar ? String(p.placar.a) : "");
  const [b, setB] = useState(p.placar ? String(p.placar.b) : "");
  const [da, setDa] = useState(p.placar?.penaltis ? String(p.placar.penaltis.a) : "");
  const [db, setDb] = useState(p.placar?.penaltis ? String(p.placar.penaltis.b) : "");
  const [statusAutoSave, setStatusAutoSave] = useState<"ocioso" | "salvando" | "salvo" | "erro">("ocioso");

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enviandoRef = useRef(false);
  const pendenteRef = useRef<Placar | null>(null);
  const ultimoSalvoRef = useRef<string>(p.placar ? `${p.placar.a}:${p.placar.b}` : "");

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (p.situacao === "folga" || p.situacao === "aguardando") return null;
  const encerrada = p.situacao === "encerrada";

  const inteiro = (v: string) => v !== "" && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 999;
  const valido = inteiro(a) && inteiro(b);
  const pedeDesempate = p.eliminatoria && valido && Number(a) === Number(b);
  const desempatePreenchido = inteiro(da) && inteiro(db) && Number(da) !== Number(db);
  const desempateValido = !pedeDesempate || desempatePreenchido;

  const cancelarAutoSave = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendenteRef.current = null;
  };

  const dispararFila = async (placar: Placar) => {
    if (enviandoRef.current) {
      pendenteRef.current = placar;
      return;
    }
    enviandoRef.current = true;
    setStatusAutoSave("salvando");
    const ok = await salvarParcial(placar);
    enviandoRef.current = false;
    if (ok) ultimoSalvoRef.current = `${placar.a}:${placar.b}`;
    if (pendenteRef.current) {
      const prox = pendenteRef.current;
      pendenteRef.current = null;
      void dispararFila(prox);
      return;
    }
    setStatusAutoSave(ok ? "salvo" : "erro");
  };

  const agendarAutoSave = (novoA: string, novoB: string) => {
    if (encerrada || !inteiro(novoA) || !inteiro(novoB)) return;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const chavePlacar = `${Number(novoA)}:${Number(novoB)}`;
    if (chavePlacar === ultimoSalvoRef.current) return;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void dispararFila({
        a: Number(novoA),
        b: Number(novoB),
        desempate: null,
        penaltis: null,
        finalizada: false,
      });
    }, 500);
  };

  const ajustarPonto = (lado: "a" | "b", delta: -1 | 1) => {
    const baseA = inteiro(a) ? Number(a) : 0;
    const baseB = inteiro(b) ? Number(b) : 0;
    const novoA = lado === "a" ? Math.min(999, Math.max(0, baseA + delta)) : baseA;
    const novoB = lado === "b" ? Math.min(999, Math.max(0, baseB + delta)) : baseB;
    const strA = String(novoA);
    const strB = String(novoB);
    setA(strA);
    setB(strB);
    agendarAutoSave(strA, strB);
  };

  const enviarExplicito = (finalizada: boolean) => {
    if (!valido) return;
    if (finalizada && !desempateValido) return;
    cancelarAutoSave();
    const penaltis = pedeDesempate && desempatePreenchido ? { a: Number(da), b: Number(db) } : null;
    const numA = Number(a);
    const numB = Number(b);
    salvar(
      {
        a: numA,
        b: numB,
        desempate: penaltis ? (penaltis.a > penaltis.b ? "a" : "b") : null,
        penaltis,
        finalizada,
      },
      () => {
        ultimoSalvoRef.current = `${numA}:${numB}`;
        if (finalizada) {
          setAberto(false);
          setStatusAutoSave("ocioso");
        } else {
          setStatusAutoSave("salvo");
        }
      },
    );
  };

  if (!aberto) {
    const rotulo = encerrada ? "Corrigir placar" : p.situacao === "em_andamento" ? "Atualizar / finalizar" : "Lançar placar";
    return (
      <button type="button" className={cx(botao("fantasma", "sm"), "mt-1 self-start")} onClick={() => setAberto(true)}>
        <Icone nome="editar" tamanho={16} /> {rotulo}
      </button>
    );
  }

  return (
    <form
      className="mt-2 flex flex-col gap-2 border-t border-marinho/10 pt-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (encerrada) {
          enviarExplicito(true);
          return;
        }
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        if (valido) {
          void dispararFila({
            a: Number(a),
            b: Number(b),
            desempate: null,
            penaltis: null,
            finalizada: false,
          });
        }
      }}
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={`Diminuir ponto de ${p.a.nome}`}
              className={cx(botao("secundario", "sm"), "min-h-9 w-8 px-0")}
              disabled={ocupado || (inteiro(a) && Number(a) <= 0)}
              onClick={() => ajustarPonto("a", -1)}
            >
              -
            </button>
            <input
              aria-label={`Placar de ${p.a.nome}`}
              type="number"
              min={0}
              max={999}
              className="campo w-14 text-center tabular-nums"
              value={a}
              onChange={(e) => {
                const v = e.target.value;
                setA(v);
                agendarAutoSave(v, b);
              }}
            />
            <button
              type="button"
              aria-label={`Aumentar ponto de ${p.a.nome}`}
              className={cx(botao("secundario", "sm"), "min-h-9 w-8 px-0")}
              disabled={ocupado || (inteiro(a) && Number(a) >= 999)}
              onClick={() => ajustarPonto("a", 1)}
            >
              +
            </button>
          </div>
          <span aria-hidden className="font-semibold text-tinta-3">
            ×
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={`Diminuir ponto de ${p.b.nome}`}
              className={cx(botao("secundario", "sm"), "min-h-9 w-8 px-0")}
              disabled={ocupado || (inteiro(b) && Number(b) <= 0)}
              onClick={() => ajustarPonto("b", -1)}
            >
              -
            </button>
            <input
              aria-label={`Placar de ${p.b.nome}`}
              type="number"
              min={0}
              max={999}
              className="campo w-14 text-center tabular-nums"
              value={b}
              onChange={(e) => {
                const v = e.target.value;
                setB(v);
                agendarAutoSave(a, v);
              }}
            />
            <button
              type="button"
              aria-label={`Aumentar ponto de ${p.b.nome}`}
              className={cx(botao("secundario", "sm"), "min-h-9 w-8 px-0")}
              disabled={ocupado || (inteiro(b) && Number(b) >= 999)}
              onClick={() => ajustarPonto("b", 1)}
            >
              +
            </button>
          </div>
        </div>
        {!encerrada && statusAutoSave !== "ocioso" && (
          <span
            role="status"
            className={cx(
              "text-xs font-semibold",
              statusAutoSave === "erro" ? "text-pink-profundo" : statusAutoSave === "salvo" ? "text-turquesa-profundo" : "text-tinta-3",
            )}
          >
            {statusAutoSave === "salvando" ? "Salvando placar..." : statusAutoSave === "salvo" ? "Placar atualizado ao vivo" : "Erro ao atualizar"}
          </span>
        )}
      </div>

      {pedeDesempate && (
        <fieldset className="flex flex-col gap-1">
          <legend className="text-xs font-semibold text-tinta-2">Empate: placar do desempate (obrigatório ao finalizar)</legend>
          <div className="flex items-center gap-2">
            <input aria-label={`Desempate de ${p.a.nome}`} type="number" min={0} max={999} className="campo w-20" value={da} onChange={(e) => setDa(e.target.value)} />
            <span aria-hidden>×</span>
            <input aria-label={`Desempate de ${p.b.nome}`} type="number" min={0} max={999} className="campo w-20" value={db} onChange={(e) => setDb(e.target.value)} />
          </div>
        </fieldset>
      )}
      <div className="flex flex-wrap gap-2">
        {!encerrada ? (
          <button
            type="button"
            className={botao("principal", "sm")}
            disabled={ocupado || statusAutoSave === "salvando" || !valido || !desempateValido}
            onClick={() => enviarExplicito(true)}
          >
            Finalizar partida
          </button>
        ) : (
          <>
            <button type="submit" className={botao("principal", "sm")} disabled={ocupado || !valido || !desempateValido}>
              Salvar correção
            </button>
            <button type="button" className={botao("secundario", "sm")} disabled={ocupado || !valido} onClick={() => enviarExplicito(false)}>
              Reabrir partida
            </button>
          </>
        )}
        {p.placar && (
          <button
            type="button"
            className={botao("perigo", "sm")}
            disabled={ocupado || statusAutoSave === "salvando"}
            onClick={() => {
              cancelarAutoSave();
              salvar(null, () => {
                ultimoSalvoRef.current = "";
                setA("");
                setB("");
                setDa("");
                setDb("");
                setStatusAutoSave("ocioso");
                setAberto(false);
              });
            }}
          >
            Apagar placar
          </button>
        )}
        <button type="button" className={botao("fantasma", "sm")} onClick={() => setAberto(false)}>
          {p.situacao === "em_andamento" ? "Recolher" : "Cancelar"}
        </button>
      </div>
    </form>
  );
}
