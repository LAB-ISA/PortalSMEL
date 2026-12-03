"use client";

import Link from "next/link";
import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";

interface Props {
  capitao: string;
  equipe: string;
  prova: string;
  data: string;
  local: string;
  confirmados: number;
  total: number;
}

export function RespostaConvite({ capitao, equipe, prova, data, local, confirmados, total }: Props) {
  const [resposta, setResposta] = useState<"aceito" | "recusado" | null>(null);

  if (resposta) {
    const aceito = resposta === "aceito";
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <span
          className={cx(
            "flex h-16 w-16 items-center justify-center rounded-full ring-2 ring-tinta",
            aceito ? "bg-turquesa text-tinta" : "bg-areia text-tinta-2",
          )}
        >
          <Icone nome={aceito ? "joinha" : "fechar"} tamanho={30} />
        </span>
        <h1 className="titulo text-4xl text-roxo">{aceito ? `Você está na ${equipe}!` : "Convite recusado"}</h1>
        <p className="text-tinta-2">
          {aceito
            ? `Avisamos ${capitao}. Agora envie seus documentos para a inscrição da equipe seguir para análise.`
            : `Avisamos ${capitao} para convidar outra pessoa.`}
        </p>
        {aceito ? (
          <div className="flex w-full flex-col gap-2">
            <Link href="/minha-conta/documentos" className={botao("principal")}>
              <Icone nome="upload" tamanho={18} /> Enviar documentos
            </Link>
            <Link href="/minha-conta" className={botao("fantasma")}>
              Ver minhas inscrições
            </Link>
          </div>
        ) : (
          <Link href="/modalidades" className={botao("secundario")}>
            Ver outras modalidades
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <span className="inline-flex items-center gap-2 self-start rounded-full bg-amarelo-claro px-3 py-1 text-xs font-bold text-amarelo-profundo">
        <Icone nome="email" tamanho={14} /> Convite para equipe
      </span>
      <h1 className="titulo text-4xl leading-tight text-roxo">
        {capitao} convidou você para a equipe {equipe}
      </h1>

      <dl className="grid gap-3 rounded-2xl bg-areia p-4 text-sm">
        {[
          { icone: "remo" as const, rotulo: "Prova", valor: prova },
          { icone: "calendario" as const, rotulo: "Data", valor: data },
          { icone: "pino" as const, rotulo: "Local", valor: local },
        ].map((d) => (
          <div key={d.rotulo} className="flex items-start gap-3">
            <Icone nome={d.icone} tamanho={18} className="mt-0.5 shrink-0 text-pink-escuro" />
            <div>
              <dt className="text-tinta-3">{d.rotulo}</dt>
              <dd className="font-semibold">{d.valor}</dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-bold">Equipe</span>
          <span className="text-tinta-3">
            {confirmados} de {total} já aceitaram
          </span>
        </div>
        <div className="flex gap-1" aria-hidden>
          {Array.from({ length: total }, (_, k) => (
            <span key={k} className={cx("h-2.5 flex-1 rounded-full", k < confirmados ? "bg-turquesa" : "bg-[#efebe5]")} />
          ))}
        </div>
      </div>

      <p className="flex items-start gap-2 text-sm text-tinta-2">
        <Icone nome="cracha" tamanho={18} className="mt-0.5 shrink-0 text-tinta-3" />
        <span>
          Você está entrando como Camila Ribeiro (camila.r@email.com). Não é você?{" "}
          <Link href="/entrar" className="font-semibold text-pink-escuro underline">
            Trocar de conta
          </Link>
        </span>
      </p>

      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <button type="button" onClick={() => setResposta("aceito")} className={cx(botao("principal", "lg"), "flex-1")}>
          Aceitar convite
        </button>
        <button type="button" onClick={() => setResposta("recusado")} className={cx(botao("secundario"), "sm:min-h-14")}>
          Recusar
        </button>
      </div>
      <p className="ajuda text-center">O convite vale até 20 de dezembro, quando as inscrições fecham.</p>
    </div>
  );
}
