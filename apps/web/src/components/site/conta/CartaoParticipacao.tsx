import Link from "next/link";
import type { ParticipacaoHistorico } from "@festival-de-verao/shared-types";
import { Icone } from "@/components/ui/Icone";
import { rotuloColocacao, type TomColocacao } from "@/lib/historico-atleta";
import { botao, cx } from "@/lib/estilos";

const PRESENCA: Record<ParticipacaoHistorico["presenca"], string> = {
  PRESENTE: "Presente",
  FALTOU: "Não compareceu",
  PENDENTE: "Aguardando a prova",
};

// Ouro, prata e bronze só na borda e no troféu; o texto fica em marinho para manter o contraste.
const TOM: Record<TomColocacao, string> = {
  ouro: "border-[#c99700] text-[#c99700]",
  prata: "border-[#7d8a99] text-[#7d8a99]",
  bronze: "border-[#a0612f] text-[#a0612f]",
  neutro: "border-linha text-tinta-3",
};

/** Uma participação no histórico: evento, prova, quem competiu, presença, colocação e os atalhos. */
export function CartaoParticipacao({ p, mostrarPessoa }: { p: ParticipacaoHistorico; mostrarPessoa: boolean }) {
  const colocacao = rotuloColocacao(p.colocacao);
  const quem = [mostrarPessoa ? p.pessoa.nome : null, p.nomeEquipe, PRESENCA[p.presenca]].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-sm font-bold text-tinta-3">{p.evento.nome}</p>
        <p className="text-lg font-bold leading-tight text-marinho">
          {p.modalidade} · {p.categoria}
        </p>
        <p className="text-sm text-tinta-2">{quem}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
        {colocacao && (
          <span className={cx("inline-flex items-center gap-1.5 rounded-full border-2 bg-white px-3 py-1", TOM[colocacao.tom])}>
            <Icone nome="trofeu" tamanho={16} />
            <span className="text-sm font-bold text-marinho">{colocacao.texto}</span>
          </span>
        )}
        <div className="flex flex-wrap gap-2">
          <Link href={`/minha-conta/inscricoes/${p.inscricaoId}`} className={botao("secundario", "sm")}>
            Ver a inscrição
          </Link>
          {p.certificado && (
            <Link href={`/minha-conta/inscricoes/${p.inscricaoId}/certificado`} className={botao("principal", "sm")}>
              <Icone nome="documento" tamanho={16} /> Certificado
            </Link>
          )}
        </div>
      </div>
    </li>
  );
}
