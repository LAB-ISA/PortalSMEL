"use client";

import {
  FORMATOS_CHAVEAMENTO,
  ROTULO_FORMATO_CHAVEAMENTO,
  montarChave,
  ROTULO_TIPO_PROVA,
  partidasDoParticipante,
  textoDoPlacar,
  validarConfigSorteio,
  type ChaveamentoAdmin,
  type FormatoChaveamento,
  type ParticipanteChaveAdmin,
  type PartidaChave,
  type AlteracaoPlacar,
  type Placar,
  type RegistroPartida,
  type RegrasSets,
} from "@festival-de-verao/shared-types";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import {
  adicionarParticipanteChave,
  atualizarParticipanteChave,
  historicoPlacarChave,
  removerParticipanteChave,
  salvarAgendaChave,
  salvarPlacarChave,
  sortearChave,
  substituirParticipanteChave,
  type ResultadoAcaoChave,
  salvarRegrasChave,
} from "@/app/admin/(painel)/acoes-chaveamento";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { HistoricoPartida } from "@/components/admin/chaveamento/HistoricoPartida";
import { CamposSets, placarDosCampos, textoDosSets } from "./CamposSets";
import { FormaDeDisputa } from "./FormaDeDisputa";
import { ProvaPainel } from "./ProvaPainel";
import { VisaoChave } from "./VisaoChave";

interface Props {
  inicial: ChaveamentoAdmin;
  /** Endereço do modo telão desta categoria. */
  telao: string;
  /** Endereço do check-in do evento. */
  checkin: string;
  /** Endereço da tela de resultados do evento. */
  resultados: string;
  /** Caminho das telas de controle das partidas desta categoria. */
  controle: string;
  /** Administração: corrige direto e aprova correções. */
  ehAdmin: boolean;
}

type Aviso = { tipo: "ok" | "erro"; texto: string } | null;

/**
 * Painel do chaveamento de uma categoria: quem entra no sorteio (vem do check-in ou é cadastrado à mão), cabeças de
 * chave, sorteio, lista de espera, substituição de desistentes e placares. As regras (o que trava e quando) são da API;
 * a tela só esconde o que não vale no momento.
 */
export function GestaoChaveamento({ inicial, telao, checkin, resultados, controle, ehAdmin }: Props) {
  const [c, setC] = useState(inicial);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [ocupado, iniciar] = useTransition();
  const [formato, setFormato] = useState<FormatoChaveamento>(inicial.formato);
  const [grupos, setGrupos] = useState(inicial.grupos ?? 2);
  const [classificados, setClassificados] = useState(inicial.classificados ?? 2);
  const [novoNome, setNovoNome] = useState("");
  const [sai, setSai] = useState("");
  const [entra, setEntra] = useState("");

  // Histórico do placar da categoria: carregado na primeira vez que alguém pede, recarregado depois de cada placar.
  const [historico, setHistorico] = useState<{ itens: AlteracaoPlacar[] | null; erro?: string; carregando: boolean }>({ itens: null, carregando: false });
  // Sobe quando outra mesa mexeu antes (409): os editores de placar remontam com o placar que está valendo.
  const [geracao, setGeracao] = useState(0);

  const nomes = useMemo(() => Object.fromEntries(c.participantes.map((p) => [p.id, p.nome])), [c.participantes]);
  const chave = useMemo(() => (c.estrutura ? montarChave(c.estrutura, c.placares, nomes) : null), [c.estrutura, c.placares, nomes]);
  const noSorteio = c.participantes.filter((p) => p.situacao === "NO_SORTEIO");
  const espera = c.participantes.filter((p) => p.situacao === "ESPERA");
  const desistentes = c.participantes.filter((p) => p.situacao === "DESISTENTE");
  const sorteado = !!c.estrutura || !!c.prova;
  // Antes do primeiro resultado dá para trocar entre chave de confrontos e prova em baterias.
  const [modo, setModo] = useState<"chave" | "prova">(inicial.prova ? "prova" : "chave");
  const config = { formato, grupos, classificados };
  const errosConfig = validarConfigSorteio(noSorteio.length, config);
  const competiu = (id: string) =>
    chave
      ? partidasDoParticipante(chave, id).some((x) => x.placar)
      : !!c.prova?.fases.some((f) => f.some((b) => b.participantes.includes(id) && b.estado !== "programada"));
  const podeSair = sorteado ? c.participantes.filter((p) => p.naChave && !competiu(p.id)) : [];

  function executar(acao: () => Promise<ResultadoAcaoChave>, depois?: () => void) {
    iniciar(async () => {
      const r = await acao();
      if (!r.ok || !r.chave) {
        // Conflito entre duas pessoas: a tela passa a mostrar o placar que está valendo.
        if (r.chave) setC(r.chave);
        if (r.conflito) {
          setGeracao((g) => g + 1);
          setHistorico({ itens: null, carregando: false });
        }
        setAviso({ tipo: "erro", texto: r.erro ?? "Não deu para salvar. Tente de novo." });
        return;
      }
      setC(r.chave);
      setAviso({ tipo: "ok", texto: r.mensagem ?? "Feito." });
      depois?.();
    });
  }

  /** Lançar, corrigir ou (placar null) apagar, com a versão que a tela estava mostrando. */
  function salvarPlacar(partidaId: string, placar: Placar | null, versao: number, depois?: () => void) {
    executar(
      () => salvarPlacarChave(c.categoriaId, partidaId, placar, versao),
      () => {
        setHistorico({ itens: null, carregando: false });
        depois?.();
      },
    );
  }

  function carregarHistorico() {
    if (historico.itens || historico.carregando) return;
    setHistorico({ itens: null, carregando: true });
    void historicoPlacarChave(c.categoriaId).then((r) =>
      setHistorico(r.ok ? { itens: r.itens ?? [], carregando: false } : { itens: null, erro: r.erro, carregando: false }),
    );
  }

  function sortearAgora() {
    if (sorteado && !window.confirm("Refazer o sorteio? A chave atual será descartada e todos serão sorteados de novo.")) return;
    executar(() => sortearChave(c.categoriaId, config));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cx("rounded-full px-3 py-1 text-sm font-bold", situacaoSelo(c).classe)}>{situacaoSelo(c).rotulo}</span>
        {sorteado && <span className="text-sm text-tinta-2">{c.estrutura ? ROTULO_FORMATO_CHAVEAMENTO[c.estrutura.formato] : ROTULO_TIPO_PROVA[c.prova!.regras.tipo]}</span>}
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

      {!c.travado && (
        <div role="radiogroup" aria-label="Como a categoria é disputada" className="flex flex-wrap gap-1 self-start rounded-2xl border border-marinho/10 bg-white p-1.5">
          {(["chave", "prova"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={modo === m}
              className={cx("min-h-11 rounded-xl px-4 text-sm font-semibold", modo === m ? "bg-marinho text-white" : "text-marinho hover:bg-nevoa")}
              onClick={() => setModo(m)}
            >
              {m === "chave" ? "Confrontos (chave)" : "Tempo ou notas (baterias)"}
            </button>
          ))}
        </div>
      )}

      {modo === "prova" && (
        <ProvaPainel c={c} nomes={nomes} ocupado={ocupado} executar={executar} resultados={resultados} ehAdmin={ehAdmin} />
      )}

      {/* Sorteio */}
      {modo === "chave" && (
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
      )}

      {modo === "chave" && c.estrutura && (
        <FormaDeDisputa
          key={JSON.stringify(c.estrutura!.regras ?? null)}
          regras={c.estrutura!.regras ?? null}
          travado={c.travado}
          ocupado={ocupado}
          salvar={(regras) => executar(() => salvarRegrasChave(c.categoriaId, regras))}
        />
      )}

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
      {modo !== "chave" ? null : chave ? (
        <section aria-labelledby="titulo-chave" className="flex flex-col gap-3">
          <h2 id="titulo-chave" className="text-xl font-bold text-marinho">
            Chave e placares
          </h2>
          <p className="text-sm text-tinta-2">Marque a hora e o lugar de cada partida: o atleta vê em &ldquo;Minha chave&rdquo; na conta dele, e o público no placar ao vivo da página do evento. A primeira partida iniciada ou o primeiro placar trava a chave. Quem vence avança sozinho; no mata-mata, empate pede o placar do desempate. Cada resultado
            vai sozinho para os <Link href={resultados} className="font-semibold text-azul hover:underline">resultados</Link> da categoria, que você publica por lá.</p>
          <VisaoChave
            chave={chave}
            agenda={c.agenda}
            registros={c.registros}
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
                  key={`${p.id}-${geracao}-${c.registros?.[p.id]?.versao ?? 0}`}
                  p={p}
                  registro={c.registros?.[p.id]}
                  ehAdmin={ehAdmin}
                  controle={controle}
                  ocupado={ocupado}
                  salvar={(pl, versao, depois) => salvarPlacar(p.id, pl, versao, depois)}
                  regras={c.estrutura?.regras ?? null}
                />
                <HistoricoPartida p={p} historico={historico} carregar={carregarHistorico} />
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
  if (!c.estrutura && !c.prova) return { rotulo: "Sem sorteio", classe: "bg-nevoa text-tinta-3" };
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

/** Hora e lugar de uma partida no painel. Aparecem na "Minha chave" do atleta, no placar ao vivo e no telão. */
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
        <Icone nome="relogio" tamanho={16} /> {atual?.horario || atual?.quadra ? "Mudar hora e lugar" : "Hora e lugar"}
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
        <input aria-label={`Lugar de ${p.rotulo}`} className="campo min-w-0 flex-1" placeholder="Praia da Vila" maxLength={60} value={quadra} onChange={(e) => setQuadra(e.target.value)} />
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

/**
 * Placar de uma partida no painel: botões − e + que gravam sozinhos o placar parcial (0,5 s depois do último toque),
 * "Finalizar partida" (o único que avança na chave e vai para os resultados), corrigir, reabrir e apagar. Toda gravação
 * leva a versão da partida: se outra mesa gravou antes, nada é salvo e o painel mostra o placar que está valendo.
 */
/**
 * Na tela da chave: lançar direto o resultado de uma partida que não foi acompanhada ao vivo, corrigir (só a
 * Administração) e o atalho para o Controle de Partidas, onde a partida é iniciada, marcada e finalizada.
 */
function EditorPlacar({
  p,
  registro,
  ehAdmin,
  controle,
  ocupado,
  salvar,
  regras,
}: {
  regras: RegrasSets | null;
  p: PartidaChave;
  registro: RegistroPartida | undefined;
  ehAdmin: boolean;
  controle: string;
  ocupado: boolean;
  salvar: (placar: Placar | null, versao: number, depois?: () => void) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [sets, setSets] = useState(() => textoDosSets(p.placar?.sets));
  const [a, setA] = useState(p.placar ? String(p.placar.a) : "");
  const [b, setB] = useState(p.placar ? String(p.placar.b) : "");
  const [da, setDa] = useState(p.placar?.penaltis ? String(p.placar.penaltis.a) : "");
  const [db, setDb] = useState(p.placar?.penaltis ? String(p.placar.penaltis.b) : "");

  if (p.situacao === "folga" || p.situacao === "aguardando") return null;
  const encerrada = p.situacao === "encerrada";
  const emJogo = p.situacao === "em_andamento";
  const emRevisao = registro?.estado === "em_revisao";

  const inteiro = (v: string) => v !== "" && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 999;
  const valido = inteiro(a) && inteiro(b);
  const pedeDesempate = p.eliminatoria && valido && Number(a) === Number(b);
  const desempatePreenchido = inteiro(da) && inteiro(db) && Number(da) !== Number(db);

  const emSets = regras ? placarDosCampos(regras, sets) : null;

  function enviar() {
    if (regras) {
      if (emSets) salvar(emSets, registro?.versao ?? 0, () => setAberto(false));
      return;
    }
    if (!valido || (pedeDesempate && !desempatePreenchido)) return;
    const penaltis = pedeDesempate ? { a: Number(da), b: Number(db) } : null;
    salvar(
      { a: Number(a), b: Number(b), desempate: penaltis ? (penaltis.a > penaltis.b ? "a" : "b") : null, penaltis, finalizada: true },
      registro?.versao ?? 0,
      () => setAberto(false),
    );
  }

  function apagar() {
    const texto = `Apagar o placar ${p.a.nome} ${textoDoPlacar(p.placar)} ${p.b.nome}?

A partida volta a ficar sem placar, sai do placar ao vivo e dos resultados. A exclusão fica registrada no histórico.`;
    if (!window.confirm(texto)) return;
    salvar(null, registro?.versao ?? 0, () => {
      setA("");
      setB("");
      setDa("");
      setDb("");
      setSets([]);
      setAberto(false);
    });
  }

  const quem = registro?.atualizadoPor && registro.atualizadoEm ? `${registro.atualizadoPor} às ${hora(registro.atualizadoEm)}` : null;
  const atalho = (
    <Link href={`${controle}/${p.id}`} className={cx(botao(encerrada ? "fantasma" : "principal", "sm"), "mt-1 self-start")}>
      <Icone nome={encerrada ? "olho" : "tocar"} tamanho={16} />
      {emRevisao ? "Ver pedido de correção" : encerrada ? (ehAdmin ? "Detalhes da partida" : "Pedir correção") : "Controlar partida"}
    </Link>
  );

  // Em andamento, pausada ou em revisão: tudo acontece na tela de controle.
  if (emJogo || emRevisao || !aberto) {
    return (
      <>
        {p.placar && quem && <p className="mt-1 text-xs text-tinta-3">Último registro: {quem}</p>}
        {atalho}
        {!emJogo && !emRevisao && (!encerrada || ehAdmin) && (
          <button type="button" className={cx(botao("fantasma", "sm"), "self-start")} onClick={() => setAberto(true)}>
            <Icone nome="editar" tamanho={16} /> {encerrada ? "Corrigir placar" : "Lançar resultado"}
          </button>
        )}
      </>
    );
  }

  return (
    <form
      className="mt-2 flex flex-col gap-2 border-t border-marinho/10 pt-2"
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      {regras ? (
        <CamposSets regras={regras} nomes={{ a: p.a.nome, b: p.b.nome }} valor={sets} mudar={setSets} />
      ) : (
      <div className="flex items-center gap-2">
        <input aria-label={`Placar de ${p.a.nome}`} type="number" min={0} max={999} className="campo w-20 text-center font-bold" value={a} onChange={(e) => setA(e.target.value)} />
        <span aria-hidden className="font-semibold text-tinta-3">
          ×
        </span>
        <input aria-label={`Placar de ${p.b.nome}`} type="number" min={0} max={999} className="campo w-20 text-center font-bold" value={b} onChange={(e) => setB(e.target.value)} />
      </div>
      )}
      {!regras && pedeDesempate && (
        <fieldset className="flex flex-col gap-1">
          <legend className="text-xs font-semibold text-tinta-2">Empate: placar do desempate (obrigatório)</legend>
          <div className="flex items-center gap-2">
            <input aria-label={`Desempate de ${p.a.nome}`} type="number" min={0} max={999} className="campo w-20" value={da} onChange={(e) => setDa(e.target.value)} />
            <span aria-hidden>×</span>
            <input aria-label={`Desempate de ${p.b.nome}`} type="number" min={0} max={999} className="campo w-20" value={db} onChange={(e) => setDb(e.target.value)} />
          </div>
        </fieldset>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={botao("principal", "sm")} disabled={ocupado || (regras ? !emSets : !valido || (pedeDesempate && !desempatePreenchido))}>
          {encerrada ? "Salvar correção" : "Salvar resultado"}
        </button>
        {encerrada && (
          <button type="button" className={botao("perigo", "sm")} disabled={ocupado} onClick={apagar}>
            Apagar placar
          </button>
        )}
        <button type="button" className={botao("fantasma", "sm")} onClick={() => setAberto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

const hora = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
