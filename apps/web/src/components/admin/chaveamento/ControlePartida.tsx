"use client";

import {
  estadoAtual,
  montarChave,
  partidasDaChave,
  ROTULO_ESTADO_PARTIDA,
  textoDoPlacar,
  type AcaoPartida,
  type AlteracaoPlacar,
  type ChaveamentoAdmin,
  type Placar,
  numerosDoPlacar,
  partidaDecidida,
  pontuarSets,
  resumoDosSets,
  textoDasRegras,
} from "@festival-de-verao/shared-types";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  acaoPartidaChave,
  conferirPartidaChave,
  historicoPlacarChave,
  salvarPlacarChave,
  type ResultadoAcaoChave,
} from "@/app/admin/(painel)/acoes-chaveamento";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { chaveMaisNova, guardarChave } from "@/lib/chaveGuardada";
import { ACOES_OFFLINE, aplicarOperacoes, type AcaoOffline } from "@/lib/filaOffline";
import { aoReceberChave, descartarPartida, enfileirar, sincronizar, useFilaOffline, usarDoAparelho } from "@/lib/useFilaOffline";
import { CamposSets, placarDosCampos, textoDosSets, type TextoSets } from "./CamposSets";
import { CLASSE_ESTADO_PARTIDA } from "./estadoPartida";
import { HistoricoPartida } from "./HistoricoPartida";

/** De quanto em quanto tempo a tela confere o que mudou e avisa que o responsável continua nela. */
const CONFERIR_MS = 5_000;

/** Identificador de cada toque (crypto.randomUUID não existe em http fora do localhost). */
function novoId(): string {
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16),
  );
}

const assinarRede = (aviso: () => void) => {
  window.addEventListener("online", aviso);
  window.addEventListener("offline", aviso);
  return () => {
    window.removeEventListener("online", aviso);
    window.removeEventListener("offline", aviso);
  };
};

const hora = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(d);
const inteiro = (v: string) => v !== "" && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 999;

interface Props {
  inicial: ChaveamentoAdmin;
  partidaId: string;
  evento: string;
  adminId: string;
  ehAdmin: boolean;
}

/**
 * Controle de uma partida, pensado para o celular na quadra: iniciar, marcar pontos, pausar, retomar e finalizar. Sem
 * sinal, esses toques ficam guardados no aparelho (a tela já mostra o resultado) e são enviados na ordem quando o sinal
 * volta; se o servidor recusar porque outra pessoa mexeu na partida, a pessoa escolhe o placar que vale. O resto
 * (assumir, correções) precisa do servidor na hora.
 */
export function ControlePartida({ inicial, partidaId, evento, adminId, ehAdmin }: Props) {
  const [c, setC] = useState(inicial);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [confirmado, setConfirmado] = useState<Date | null>(null);
  const [semResposta, setSemResposta] = useState(false);
  const [historico, setHistorico] = useState<{ itens: AlteracaoPlacar[] | null; erro?: string; carregando: boolean }>({ itens: null, carregando: false });
  const online = useSyncExternalStore(assinarRede, () => navigator.onLine, () => true);

  const nomes = useMemo(() => Object.fromEntries(c.participantes.map((p) => [p.id, p.nome])), [c.participantes]);
  const pServidor = useMemo(
    () => (c.estrutura ? partidasDaChave(montarChave(c.estrutura, c.placares, nomes)).find((x) => x.id === partidaId) : undefined),
    [c.estrutura, c.placares, nomes, partidaId],
  );
  const registro = c.registros?.[partidaId];
  const versao = registro?.versao ?? 0;
  const estadoServidor = estadoAtual(registro?.estado, pServidor?.placar);

  // Toques desta partida guardados no aparelho: a tela mostra o que eles resultam, mesmo antes de chegarem ao servidor.
  const guardados = useFilaOffline();
  const minhas = useMemo(
    () => guardados.ops.filter((o) => o.adminId === adminId && o.categoriaId === c.categoriaId && o.partidaId === partidaId),
    [guardados.ops, adminId, c.categoriaId, partidaId],
  );
  const emEspera = minhas.filter((o) => o.estado === "pendente");
  const conflito = minhas.find((o) => o.estado === "conflito");
  const local = useMemo(() => aplicarOperacoes({ estado: estadoServidor, placar: pServidor?.placar ?? null }, minhas), [estadoServidor, pServidor, minhas]);
  const p = useMemo(() => (pServidor && minhas.length ? { ...pServidor, placar: local.placar } : pServidor), [pServidor, minhas.length, local.placar]);
  const estado = minhas.length ? local.estado : estadoServidor;
  const responsavel = registro?.responsavel ?? null;
  const souResponsavel = responsavel?.id === adminId || (minhas.length > 0 && !responsavel);
  const emJogo = estado === "em_andamento" || estado === "pausada";
  const controlo = emJogo && (souResponsavel || !responsavel);
  // Iniciar, pontos, pausar, retomar e finalizar valem sem sinal. O resto precisa do servidor e de nada pendente.
  const travadoLocal = enviando || !!conflito;
  const travado = enviando || !online || minhas.length > 0;
  const agenda = c.agenda[partidaId];

  // O que a tela mostra enquanto os toques ainda estão a caminho do servidor.
  const [previa, setPrevia] = useState<Placar | null>(null);
  const fila = useRef<Placar[]>([]);
  const rodando = useRef(false);
  const versaoRef = useRef(versao);
  useEffect(() => {
    versaoRef.current = versao;
  }, [versao]);

  const receber = useCallback((chave: ChaveamentoAdmin) => {
    setC(chave);
    guardarChave(chave);
    versaoRef.current = chave.registros?.[partidaId]?.versao ?? 0;
    setConfirmado(new Date());
    setSemResposta(false);
  }, [partidaId]);

  // Aberta sem sinal, a página vem da cópia do aparelho (de quando foi baixada): vale a chave que a tela viu por último.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const mais = chaveMaisNova(inicial, partidaId);
      if (mais === inicial) guardarChave(inicial);
      else setC(mais);
    }, 0);
    return () => window.clearTimeout(id);
  }, [inicial, partidaId]);

  // O envio em segundo plano trouxe a chave nova.
  useEffect(() => aoReceberChave((chave) => chave.categoriaId === c.categoriaId && receber(chave)), [c.categoriaId, receber]);

  /** Guarda toques no aparelho (sem sinal, ou com toques anteriores ainda na fila) e tenta enviar. */
  function guardarOffline(itens: { id: string; tipo: "placar" | "acao"; acao?: AcaoOffline; placar?: Placar }[]): boolean {
    for (const i of itens) {
      const coube = enfileirar({ ...i, adminId, categoriaId: c.categoriaId, partidaId, criadoEm: new Date().toISOString(), href: window.location.pathname, versaoBase: versaoRef.current });
      if (!coube) {
        setAviso({ tipo: "erro", texto: "Não coube no aparelho. Espere o sinal voltar antes de continuar." });
        return false;
      }
    }
    setPrevia(null);
    setAviso({ tipo: "ok", texto: "Guardado no aparelho. Vai para o servidor quando o sinal voltar." });
    void sincronizar(adminId);
    return true;
  }

  /**
   * Envia e trata a resposta. Recusa: a tela mostra o que está valendo. Sem rede (ou servidor fora do ar): devolve
   * "semrede" e quem chamou decide guardar o toque no aparelho; o mesmo código de operação nunca grava duas vezes.
   */
  async function enviar(pedido: () => Promise<ResultadoAcaoChave>, guardavel = false): Promise<boolean | "semrede"> {
    let r: ResultadoAcaoChave;
    try {
      r = await pedido();
    } catch {
      if (!guardavel) {
        setSemResposta(true);
        setAviso({ tipo: "erro", texto: "Sem resposta do servidor: confira o placar antes de tocar de novo." });
      }
      return "semrede";
    }
    if (!r.ok && r.temporario && guardavel) return "semrede";
    if (r.chave) receber(r.chave);
    setHistorico({ itens: null, carregando: false });
    if (!r.ok) {
      setAviso({ tipo: "erro", texto: r.erro ?? "Não deu para salvar. Tente de novo." });
      return false;
    }
    setAviso({ tipo: "ok", texto: r.mensagem ?? "Feito." });
    return true;
  }

  async function esvaziarFila() {
    if (rodando.current) return;
    rodando.current = true;
    setEnviando(true);
    while (fila.current.length) {
      const placar = fila.current.shift()!;
      const id = novoId();
      const ok = await enviar(() => salvarPlacarChave(c.categoriaId, partidaId, placar, versaoRef.current, id), true);
      if (ok === "semrede") {
        // O primeiro leva o mesmo código (pode ter chegado); os que ainda não saíram ganham o seu.
        const resto = fila.current.splice(0).map((x) => ({ id: novoId(), tipo: "placar" as const, placar: x }));
        guardarOffline([{ id, tipo: "placar", placar }, ...resto]);
        break;
      }
      if (!ok) fila.current = [];
    }
    rodando.current = false;
    setEnviando(false);
    setPrevia(null);
  }

  const regras = c.estrutura?.regras ?? null;
  const base: Placar = previa ?? p?.placar ?? { a: 0, b: 0, desempate: null, finalizada: false };
  // Em sets, os números grandes são os pontos do set em disputa.
  const placarNaTela = numerosDoPlacar(regras && base.finalizada === false ? { ...base, atual: base.atual ?? (partidaDecidida(regras, base) ? null : { a: 0, b: 0 }) } : base);
  const decidida = !!regras && partidaDecidida(regras, base);

  function proximo(lado: "a" | "b", delta: -1 | 1): Placar | null {
    if (regras) return pontuarSets(regras, base, lado, delta);
    const valor = Math.min(999, Math.max(0, base[lado] + delta));
    return valor === base[lado] ? null : { a: base.a, b: base.b, [lado]: valor, desempate: null, penaltis: null, finalizada: false };
  }

  function pontuar(lado: "a" | "b", delta: -1 | 1) {
    const novo = proximo(lado, delta);
    if (!novo) return;
    if (!online || minhas.length > 0) {
      guardarOffline([{ id: novoId(), tipo: "placar", placar: novo }]);
      return;
    }
    setPrevia(novo);
    fila.current.push(novo);
    void esvaziarFila();
  }

  async function agir(acao: AcaoPartida, extra: { motivo?: string; placar?: Placar } = {}) {
    if (rodando.current) return false;
    const guardavel = (ACOES_OFFLINE as readonly string[]).includes(acao);
    const id = novoId();
    const guardar = () => guardarOffline([{ id, tipo: "acao", acao: acao as AcaoOffline, ...(extra.placar ? { placar: extra.placar } : {}) }]);
    if (guardavel && (!online || minhas.length > 0)) return guardar();
    rodando.current = true;
    setEnviando(true);
    const ok = await enviar(() => acaoPartidaChave(c.categoriaId, partidaId, { acao, versao: versaoRef.current, operacaoId: id, ...extra }), guardavel);
    rodando.current = false;
    setEnviando(false);
    if (ok === "semrede") return guardavel ? guardar() : false;
    return ok;
  }

  // Confere o que mudou (e dá o sinal de responsável) só com a tela visível e sem nada a caminho.
  useEffect(() => {
    const id = window.setInterval(async () => {
      if (rodando.current || document.visibilityState !== "visible" || !navigator.onLine) return;
      try {
        const chave = await conferirPartidaChave(c.categoriaId, partidaId, souResponsavel);
        if (rodando.current) return;
        if (chave) receber(chave);
        else setSemResposta(true);
      } catch {
        setSemResposta(true);
      }
    }, CONFERIR_MS);
    return () => window.clearInterval(id);
  }, [c.categoriaId, partidaId, souResponsavel, receber]);

  // No celular, a tela já abre na partida (o cabeçalho do evento fica acima, ao rolar).
  const topo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(max-width: 640px)").matches) topo.current?.scrollIntoView({ block: "start" });
  }, []);

  // Placar final, desempate e correção.
  const [desempate, setDesempate] = useState({ a: "", b: "" });
  const [correcao, setCorrecao] = useState({ a: "", b: "", da: "", db: "", motivo: "" });
  const [corrigindo, setCorrigindo] = useState(false);
  const [setsCorretos, setSetsCorretos] = useState<TextoSets>([]);

  if (!p) return <p className="cartao p-4 text-sm text-tinta-2">Esta partida não existe mais: o sorteio pode ter sido refeito.</p>;

  const semAdversario = p.situacao === "aguardando" || p.situacao === "folga";
  const empate = !regras && !!p.eliminatoria && placarNaTela.a === placarNaTela.b;
  const desempateOk = inteiro(desempate.a) && inteiro(desempate.b) && desempate.a !== desempate.b;

  async function finalizar() {
    const penaltis = empate ? { a: Number(desempate.a), b: Number(desempate.b) } : null;
    const placar: Placar = regras
      ? { ...base, atual: null, finalizada: true }
      : { ...placarNaTela, penaltis, desempate: penaltis ? (penaltis.a > penaltis.b ? "a" : "b") : null, finalizada: true };
    if (!window.confirm(`Finalizar a partida com ${p!.a.nome} ${placar.a} x ${placar.b} ${p!.b.nome}?`)) return;
    await agir("finalizar", { placar });
  }

  const correcaoSets = regras ? placarDosCampos(regras, setsCorretos) : null;
  const correcaoEmpate = !regras && !!p.eliminatoria && inteiro(correcao.a) && Number(correcao.a) === Number(correcao.b);
  const numerosOk = regras
    ? !!correcaoSets
    : inteiro(correcao.a) && inteiro(correcao.b) && (!correcaoEmpate || (inteiro(correcao.da) && inteiro(correcao.db) && correcao.da !== correcao.db));
  const correcaoOk = numerosOk && (ehAdmin || correcao.motivo.trim().length > 0);

  async function corrigir(e: React.FormEvent) {
    e.preventDefault();
    if (!correcaoOk) return;
    const penaltis = correcaoEmpate ? { a: Number(correcao.da), b: Number(correcao.db) } : null;
    const placar: Placar = correcaoSets ?? {
      a: Number(correcao.a),
      b: Number(correcao.b),
      penaltis,
      desempate: penaltis ? (penaltis.a > penaltis.b ? "a" : "b") : null,
      finalizada: true,
    };
    const ok = ehAdmin
      ? await enviar(() => salvarPlacarChave(c.categoriaId, partidaId, placar, versaoRef.current, novoId()))
      : await agir("solicitar_correcao", { placar, motivo: correcao.motivo });
    if (ok === true) setCorrigindo(false);
  }

  const lado = (qual: "a" | "b") => {
    const nome = p[qual].nome;
    return (
      <div className="flex min-w-0 flex-col items-center gap-2 rounded-lg border border-linha p-3">
        <span className="w-full truncate text-center text-base font-bold text-marinho" title={nome}>
          {nome}
        </span>
        <span className="text-6xl font-bold tabular-nums text-tinta" aria-live="polite" aria-label={`Placar de ${nome}`}>
          {semAdversario || estado === "programada" ? "–" : placarNaTela[qual]}
        </span>
        {estado === "em_andamento" && controlo && (
          <>
            <button type="button" className={cx(botao("principal", "lg"), "min-h-20 w-full text-2xl")} disabled={!!conflito || decidida} onClick={() => pontuar(qual, 1)}>
              +1<span className="sr-only"> ponto para {nome}</span>
            </button>
            <button type="button" className={cx(botao("secundario"), "w-full")} disabled={!!conflito || !proximo(qual, -1)} onClick={() => pontuar(qual, -1)}>
              −1<span className="sr-only"> ponto de {nome}</span>
            </button>
          </>
        )}
      </div>
    );
  };

  return (
    <div ref={topo} className="mx-auto flex w-full max-w-xl scroll-mt-24 flex-col gap-4">
      <p
        role="status"
        className={cx(
          "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold",
          !online || semResposta || conflito || emEspera.length ? "bg-pink-claro text-pink-profundo" : "bg-verde-claro text-verde-escuro",
        )}
      >
        <span aria-hidden className={cx("size-2.5 rounded-full", !online || semResposta || conflito || emEspera.length ? "bg-pink-profundo" : "bg-verde-escuro")} />
        {conflito
          ? "Conflito para resolver: escolha qual placar vale."
          : !online
            ? emEspera.length
              ? `Sem internet: ${emEspera.length} ${emEspera.length === 1 ? "toque guardado" : "toques guardados"} neste aparelho. Eles são enviados quando o sinal voltar.`
              : "Sem internet: dá para continuar. Os toques ficam guardados neste aparelho."
            : emEspera.length
              ? `Enviando ${emEspera.length} ${emEspera.length === 1 ? "toque" : "toques"} guardados…`
              : semResposta
                ? "Servidor sem resposta. Tentando de novo…"
                : enviando
                  ? "Salvando…"
                  : confirmado
                    ? `Conectado · confirmado às ${hora(confirmado)}`
                    : "Conectado"}
      </p>

      {conflito && (
        <div role="alert" className="flex flex-col gap-3 rounded-md bg-laranja-claro p-3 text-sm text-laranja-profundo">
          <p className="font-semibold">Conflito: esta partida mudou no servidor enquanto o celular estava sem sinal.</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="font-semibold">No aparelho</dt>
            <dd>
              {textoDoPlacar(local.placar)} · {ROTULO_ESTADO_PARTIDA[local.estado]}
            </dd>
            <dt className="font-semibold">No servidor</dt>
            <dd>
              {textoDoPlacar(pServidor?.placar)} · {ROTULO_ESTADO_PARTIDA[estadoServidor]}
            </dd>
          </dl>
          <p>Motivo: {conflito.erro}</p>
          <p>Nada é trocado sozinho. Escolha qual placar vale.</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={botao("principal")}
              disabled={!online}
              onClick={() => {
                usarDoAparelho(c.categoriaId, partidaId, adminId);
                void sincronizar(adminId);
              }}
            >
              Usar o do aparelho
            </button>
            <button
              type="button"
              className={botao("secundario")}
              onClick={() => {
                if (window.confirm("Descartar o que foi marcado neste aparelho e ficar com o placar do servidor?")) descartarPartida(c.categoriaId, partidaId, adminId);
              }}
            >
              Usar o do servidor
            </button>
          </div>
        </div>
      )}

      <div className="cartao flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col">
            <span className="text-xs font-semibold text-tinta-3">
              {evento} · {c.modalidade} · {c.categoria}
            </span>
            <span className="text-lg font-bold text-marinho">{p.rotulo}</span>
            <span className="text-sm text-tinta-2">{[agenda?.horario, agenda?.quadra].filter(Boolean).join(" · ") || "Sem hora e lugar"}</span>
          </div>
          <span className={cx("rounded-full px-3 py-1 text-sm font-bold", CLASSE_ESTADO_PARTIDA[estado])}>{ROTULO_ESTADO_PARTIDA[estado]}</span>
        </div>

        {/* Em outra aba: o placar grande vai para a TV ou o projetor e o controle continua aqui. */}
        <a href={`/admin/telao/${c.categoriaId}/${partidaId}`} target="_blank" rel="noopener" className={cx(botao("secundario"), "w-full")}>
          <Icone nome="olho" tamanho={18} /> Modo telão
        </a>

        <div className="grid grid-cols-2 gap-3">
          {lado("a")}
          {lado("b")}
        </div>
        {regras && (
          <p className="text-center text-sm font-semibold text-tinta-2" aria-live="polite">
            {textoDasRegras(regras)}
            {estado !== "programada" && base.finalizada === false && (
              <span className="mt-1 block text-lg font-bold text-marinho">
                {`Sets ${base.a} × ${base.b}`}
                {!!base.sets?.length && ` (${base.sets.map((s) => `${s.a}-${s.b}`).join(", ")})`}
              </span>
            )}
            {base.finalizada !== false && !!base.sets?.length && <span className="mt-1 block text-lg font-bold text-marinho">{resumoDosSets(base)}</span>}
            {decidida && base.finalizada === false && <span className="mt-1 block text-verde-escuro">Jogo decidido: toque em Finalizar.</span>}
          </p>
        )}
        {p.placar?.penaltis && (
          <p className="text-center text-sm text-tinta-2">
            Desempate: {p.placar.penaltis.a} × {p.placar.penaltis.b}
          </p>
        )}

        <p className="text-sm text-tinta-2">
          {responsavel ? (
            <>
              {emJogo ? "Controlando: " : "Conduzida por: "}
              <strong>{souResponsavel ? "você" : responsavel.nome}</strong>
              {emJogo && !souResponsavel && responsavel.semSinal && " (sem sinal)"}
            </>
          ) : emJogo ? (
            "Ninguém está controlando: o primeiro toque assume."
          ) : null}
        </p>

        {aviso && (
          <p role="alert" className={cx("rounded-md px-3 py-2 text-sm font-semibold", aviso.tipo === "erro" ? "bg-pink-claro text-pink-profundo" : "bg-nevoa text-tinta-2")}>
            {aviso.texto}
          </p>
        )}

        {emJogo && !controlo && (
          <div className="flex flex-col gap-2 rounded-md bg-amarelo-claro p-3 text-sm text-amarelo-profundo">
            <p className="font-semibold">{responsavel?.nome} está controlando esta partida. Você está só acompanhando.</p>
            <button
              type="button"
              className={cx(botao("secundario"), "self-start")}
              disabled={travado || (!ehAdmin && !responsavel?.semSinal)}
              onClick={() => {
                if (window.confirm(`Assumir o controle no lugar de ${responsavel?.nome}?`)) void agir("assumir");
              }}
            >
              Assumir o controle
            </button>
            {!ehAdmin && !responsavel?.semSinal && <p className="text-xs">Dá para assumir se a pessoa liberar ou ficar sem sinal por 1 minuto.</p>}
          </div>
        )}

        {estado === "programada" &&
          (semAdversario ? (
            <p className="text-sm text-tinta-2">Esta partida ainda não tem os dois participantes.</p>
          ) : (
            <button type="button" className={cx(botao("chamada", "lg"), "w-full")} disabled={travadoLocal} onClick={() => void agir("iniciar")}>
              <Icone nome="tocar" tamanho={20} /> Iniciar partida
            </button>
          ))}

        {controlo && (
          <>
            {empate && (
              <fieldset className="flex flex-col gap-1">
                <legend className="text-sm font-semibold text-tinta-2">Empate: placar do desempate (para finalizar)</legend>
                <div className="flex items-center gap-2">
                  <input aria-label={`Desempate de ${p.a.nome}`} inputMode="numeric" className="campo w-24 text-center" value={desempate.a} onChange={(e) => setDesempate({ ...desempate, a: e.target.value })} />
                  <span aria-hidden>×</span>
                  <input aria-label={`Desempate de ${p.b.nome}`} inputMode="numeric" className="campo w-24 text-center" value={desempate.b} onChange={(e) => setDesempate({ ...desempate, b: e.target.value })} />
                </div>
              </fieldset>
            )}
            <div className="grid grid-cols-2 gap-3">
              {estado === "pausada" ? (
                <button type="button" className={cx(botao("chamada", "lg"))} disabled={travadoLocal} onClick={() => void agir("retomar")}>
                  <Icone nome="tocar" tamanho={20} /> Retomar
                </button>
              ) : (
                <button type="button" className={cx(botao("secundario", "lg"))} disabled={travadoLocal} onClick={() => void agir("pausar")}>
                  <Icone nome="pausar" tamanho={20} /> Pausar
                </button>
              )}
              <button type="button" className={botao("principal", "lg")} disabled={travadoLocal || (empate && !desempateOk) || (!!regras && !decidida)} onClick={() => void finalizar()}>
                <Icone nome="check" tamanho={20} /> Finalizar
              </button>
            </div>
            {souResponsavel && (
              <button type="button" className={cx(botao("fantasma", "sm"), "self-start")} disabled={travado} onClick={() => void agir("liberar")}>
                Passar o controle para outra pessoa
              </button>
            )}
          </>
        )}

        {estado === "em_revisao" && registro?.correcao && (
          <div className="flex flex-col gap-2 rounded-md bg-laranja-claro p-3 text-sm text-laranja-profundo">
            <p className="font-semibold">
              {registro.correcao.por} pediu para mudar para {textoDoPlacar(registro.correcao.placar)}
            </p>
            <p>Motivo: {registro.correcao.motivo}</p>
            <p>O público continua vendo {textoDoPlacar(p.placar)} até a aprovação.</p>
            {ehAdmin ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" className={botao("principal")} disabled={travado} onClick={() => void agir("aprovar_correcao")}>
                  Aprovar correção
                </button>
                <button type="button" className={botao("secundario")} disabled={travado} onClick={() => void agir("recusar_correcao")}>
                  Recusar
                </button>
              </div>
            ) : (
              <p>Aguardando a Administração.</p>
            )}
          </div>
        )}

        {estado === "finalizada" &&
          (corrigindo ? (
            <form className="flex flex-col gap-3 border-t border-linha pt-3" onSubmit={corrigir}>
              {regras ? (
                <CamposSets regras={regras} nomes={{ a: p.a.nome, b: p.b.nome }} valor={setsCorretos} mudar={setSetsCorretos} />
              ) : (
              <div className="flex items-center justify-center gap-2">
                <input aria-label={`Placar correto de ${p.a.nome}`} inputMode="numeric" className="campo w-24 text-center text-lg font-bold" value={correcao.a} onChange={(e) => setCorrecao({ ...correcao, a: e.target.value })} />
                <span aria-hidden>×</span>
                <input aria-label={`Placar correto de ${p.b.nome}`} inputMode="numeric" className="campo w-24 text-center text-lg font-bold" value={correcao.b} onChange={(e) => setCorrecao({ ...correcao, b: e.target.value })} />
              </div>
              )}
              {correcaoEmpate && (
                <div className="flex items-center justify-center gap-2 text-sm">
                  Desempate
                  <input aria-label={`Desempate correto de ${p.a.nome}`} inputMode="numeric" className="campo w-20 text-center" value={correcao.da} onChange={(e) => setCorrecao({ ...correcao, da: e.target.value })} />
                  ×
                  <input aria-label={`Desempate correto de ${p.b.nome}`} inputMode="numeric" className="campo w-20 text-center" value={correcao.db} onChange={(e) => setCorrecao({ ...correcao, db: e.target.value })} />
                </div>
              )}
              {!ehAdmin && (
                <label className="flex flex-col gap-1 text-sm font-semibold text-tinta-2">
                  Motivo da correção
                  <input className="campo" maxLength={300} value={correcao.motivo} onChange={(e) => setCorrecao({ ...correcao, motivo: e.target.value })} />
                </label>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="submit" className={botao("principal")} disabled={travado || !correcaoOk}>
                  {ehAdmin ? "Salvar correção" : "Enviar pedido"}
                </button>
                <button type="button" className={botao("fantasma")} onClick={() => setCorrigindo(false)}>
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <button type="button" className={cx(botao("secundario"), "self-start")} onClick={() => {
              setSetsCorretos(textoDosSets(p.placar?.sets));
              setCorrigindo(true);
            }}>
              <Icone nome="editar" tamanho={18} /> {ehAdmin ? "Corrigir placar" : "Solicitar correção"}
            </button>
          ))}

        <HistoricoPartida
          key={versao}
          p={p}
          historico={historico}
          carregar={() => {
            if (historico.itens || historico.carregando) return;
            setHistorico({ itens: null, carregando: true });
            void historicoPlacarChave(c.categoriaId).then((r) =>
              setHistorico(r.ok ? { itens: r.itens ?? [], carregando: false } : { itens: null, erro: r.erro, carregando: false }),
            );
          }}
        />
      </div>
    </div>
  );
}
