import { ROTULO_SITUACAO_MINHA_CHAVE, type MinhaChave, type PartidaMinhaChave } from "@festival-de-verao/shared-types";
import { AtualizarAoVivo } from "@/components/site/eventos/AtualizarAoVivo";
import { Icone } from "@/components/ui/Icone";
import { placarMeuTexto, quandoOnde } from "@/lib/chave-texto";
import { formatarDataIso } from "@/lib/conta";
import { cx } from "@/lib/estilos";

const RESULTADO = {
  venceu: { rotulo: "Venceu", classe: "bg-verde-claro text-verde-escuro" },
  perdeu: { rotulo: "Perdeu", classe: "bg-pink-claro text-pink-profundo" },
  empatou: { rotulo: "Empatou", classe: "bg-nevoa text-tinta-2" },
} as const;

const AVISO: Partial<Record<MinhaChave["situacao"], string>> = {
  aguardando_sorteio: "Seu check-in já foi feito. Quando a organização sortear a chave, contra quem você joga, a hora e o lugar aparecem aqui.",
  lista_espera: "Você chegou depois do sorteio e ficou na lista de espera da chave. Se alguém desistir, a organização pode chamar você.",
  desistente: "Você saiu desta chave. Procure a organização se achar que foi engano.",
};

function Quando({ chave, p }: { chave: MinhaChave; p: PartidaMinhaChave }) {
  const definido = quandoOnde(p);
  if (definido) return <span className="font-bold text-azul-escuro">{definido}</span>;
  const padrao = [chave.horarioPadrao, chave.local].filter(Boolean).join(" · ");
  return <span className="text-tinta-2">Hora e lugar a definir{padrao ? ` (prova: ${padrao})` : ""}</span>;
}

function ProximaPartida({ chave, p }: { chave: MinhaChave; p: PartidaMinhaChave }) {
  const aoVivo = p.situacao === "em_andamento";
  return (
    <div className={cx("flex flex-col gap-1 rounded-xl border-2 p-4", aoVivo ? "border-pink-escuro bg-pink-claro/40" : "border-azul bg-azul-claro")}>
      <span className={cx("text-xs font-bold uppercase tracking-wide", aoVivo ? "text-pink-profundo" : "text-azul-escuro")}>
        {aoVivo ? "Em andamento" : p.situacao === "pronta" ? "Sua próxima partida" : "Você avança para"} · {p.rotulo}
      </span>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-lg font-bold text-marinho">
          {p.bateria ? `Com ${p.adversario}` : p.adversarioDefinido ? `Contra ${p.adversario}` : `Adversário: ${p.adversario}`}
        </span>
        {aoVivo && p.placar && <span className="text-lg font-bold tabular-nums text-pink-profundo">{placarMeuTexto(p)}</span>}
        {p.bateria?.marca && <span className="text-lg font-bold tabular-nums text-pink-profundo">{p.bateria.marca}</span>}
      </div>
      <span className="text-sm">
        <Quando chave={chave} p={p} />
      </span>
    </div>
  );
}

/**
 * "Minha chave" na inscrição: depois do sorteio, contra quem o atleta joga, a hora e o lugar, e o placar de cada partida.
 * Antes do sorteio, só avisa o que falta. Quem ainda não fez o check-in não vê nada (o cartão nem aparece).
 */
export function CartaoMinhaChave({ chave }: { chave: MinhaChave }) {
  if (chave.situacao === "aguardando_check_in") return null;
  const aviso = AVISO[chave.situacao];
  const naChave = !aviso;
  const andando = chave.situacao === "sorteado" || chave.situacao === "em_andamento";
  // A próxima partida já aparece em destaque: a lista traz as outras (as que já foram jogadas e as que vêm depois).
  const outras = naChave ? chave.partidas.filter((p) => p.id !== chave.proxima?.id) : [];

  return (
    <section aria-labelledby="titulo-minha-chave" className="flex flex-col gap-4 rounded-md border border-linha bg-white p-5">
      {andando && <AtualizarAoVivo />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-minha-chave" className="text-2xl font-bold text-marinho">
          Minha chave
        </h2>
        <span className={cx("rounded-full px-3 py-1 text-xs font-bold", chave.situacao === "campeao" ? "bg-amarelo-claro text-marinho" : "bg-nevoa text-tinta-2")}>
          {ROTULO_SITUACAO_MINHA_CHAVE[chave.situacao]}
        </span>
      </div>

      {aviso && <p className="text-sm text-tinta-2">{aviso}</p>}

      {chave.situacao === "campeao" && (
        <p className="flex items-center gap-2 rounded-xl bg-amarelo-claro p-3 font-bold text-marinho">
          <Icone nome="trofeu" tamanho={22} /> Parabéns, você é o campeão da categoria!
        </p>
      )}
      {chave.situacao === "eliminado" && <p className="text-sm text-tinta-2">Você foi eliminado da chave. Obrigado por participar!</p>}

      {naChave && chave.proxima && <ProximaPartida chave={chave} p={chave.proxima} />}
      {naChave && !chave.proxima && andando && <p className="text-sm text-tinta-2">Aguarde: as próximas partidas aparecem aqui assim que forem definidas.</p>}

      {outras.length > 0 && (
        <ul className="flex flex-col divide-y divide-linha rounded-md border border-linha" aria-label="Minhas partidas">
          {outras.map((p) => (
            <li key={p.id} className="flex flex-col gap-1 p-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <span className="min-w-0">
                <span className="font-semibold">{p.adversarioDefinido ? p.adversario : <span className="italic text-tinta-3">{p.adversario}</span>}</span>
                <span className="ml-2 text-xs text-tinta-3">{p.rotulo}</span>
              </span>
              {p.situacao === "encerrada" && p.bateria ? (
                <span className="shrink-0 font-bold tabular-nums text-marinho">
                  {[p.bateria.posicao ? `${p.bateria.posicao}º` : "", p.bateria.marca].filter(Boolean).join(" · ")}
                </span>
              ) : p.situacao === "encerrada" && p.resultado ? (
                <span className="flex shrink-0 items-center gap-2">
                  <span className="font-bold tabular-nums text-marinho">{placarMeuTexto(p)}</span>
                  <span className={cx("rounded-full px-2 py-0.5 text-xs font-bold", RESULTADO[p.resultado].classe)}>{RESULTADO[p.resultado].rotulo}</span>
                </span>
              ) : p.situacao === "folga" ? (
                <span className="text-xs font-semibold text-tinta-3">Folga: avança direto</span>
              ) : (
                <span className="shrink-0 text-xs">
                  <Quando chave={chave} p={p} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {naChave && chave.dia && (
        <p className="text-xs text-tinta-3">
          Prova em {formatarDataIso(chave.dia)} · {chave.local}. A hora e o lugar de cada partida são definidos pela organização no dia e podem mudar: confira aqui e no
          local.
        </p>
      )}
    </section>
  );
}
