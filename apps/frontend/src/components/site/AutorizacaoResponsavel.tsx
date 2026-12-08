"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { aplicarMascaraCpf, aplicarMascaraTelefone } from "@/lib/conta";
import { botao, cx } from "@/lib/estilos";

interface Props {
  atleta: string;
  idade: number;
  prova: string;
  equipe: string;
  data: string;
  local: string;
}

const declaracoes = [
  "Autorizo a participação na prova e nas atividades do festival.",
  "Li o regulamento da modalidade e o termo de responsabilidade.",
  "Declaro estar ciente de que a prova exige boa condição física.",
  "Autorizo atendimento médico de emergência, se for preciso.",
];

export function AutorizacaoResponsavel({ atleta, idade, prova, equipe, data, local }: Props) {
  const [marcadas, setMarcadas] = useState<boolean[]>(declaracoes.map(() => false));
  const [assinado, setAssinado] = useState(false);
  const tudo = marcadas.every(Boolean);

  if (assinado) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-turquesa text-tinta ring-2 ring-tinta">
          <Icone nome="check" tamanho={30} traco={2.6} />
        </span>
        <h1 className="titulo text-4xl text-roxo">Autorização registrada</h1>
        <p className="text-tinta-2">
          Obrigado. Avisamos {atleta} e a equipe por e-mail. Uma cópia assinada foi enviada para você.
        </p>
        <button type="button" className={botao("secundario")}>
          <Icone nome="baixar" tamanho={18} /> Baixar comprovante
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (tudo) setAssinado(true);
      }}
    >
      <span className="inline-flex items-center gap-2 self-start rounded-full bg-laranja-claro px-3 py-1 text-xs font-bold text-laranja-profundo">
        <Icone nome="escudo" tamanho={14} /> Autorização do responsável
      </span>
      <h1 className="titulo text-4xl leading-tight text-roxo">
        {atleta}, {idade} anos, quer participar do festival
      </h1>
      <p className="text-sm text-tinta-2">
        Como {atleta} é menor de idade, a inscrição só é confirmada depois da sua autorização. Leva menos de 2 minutos.
      </p>

      <dl className="grid gap-3 rounded-2xl bg-areia p-4 text-sm sm:grid-cols-2">
        {[
          { rotulo: "Prova", valor: prova },
          { rotulo: "Equipe", valor: equipe },
          { rotulo: "Data", valor: data },
          { rotulo: "Local", valor: local },
        ].map((d) => (
          <div key={d.rotulo}>
            <dt className="text-tinta-3">{d.rotulo}</dt>
            <dd className="font-semibold">{d.valor}</dd>
          </div>
        ))}
      </dl>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-bold">Seus dados</legend>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="resp-nome" className="rotulo">
            Nome completo
          </label>
          <input id="resp-nome" className="campo" autoComplete="name" defaultValue="Sandra Pires" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="resp-cpf" className="rotulo">
            CPF
          </label>
          <input
            id="resp-cpf"
            className="campo"
            inputMode="numeric"
            maxLength={14}
            placeholder="000.000.000-00"
            onChange={(e) => {
              e.currentTarget.value = aplicarMascaraCpf(e.currentTarget.value);
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="resp-parentesco" className="rotulo">
            Parentesco
          </label>
          <select id="resp-parentesco" className="campo" defaultValue="Mãe">
            <option>Mãe</option>
            <option>Pai</option>
            <option>Avó ou avô</option>
            <option>Tutor legal</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="resp-tel" className="rotulo">
            Telefone para emergência
          </label>
          <input
            id="resp-tel"
            className="campo"
            inputMode="tel"
            maxLength={15}
            placeholder="(22) 90000-0000"
            onChange={(e) => {
              e.currentTarget.value = aplicarMascaraTelefone(e.currentTarget.value);
            }}
          />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lg font-bold">Declarações</legend>
        {declaracoes.map((d, k) => (
          <label key={d} className={cx("flex min-h-12 items-start gap-3 rounded-2xl border-2 p-3 text-sm", marcadas[k] ? "border-turquesa bg-turquesa-claro" : "border-linha")}>
            <input
              type="checkbox"
              checked={marcadas[k]}
              onChange={(e) => setMarcadas((m) => m.map((v, j) => (j === k ? e.target.checked : v)))}
              className="mt-0.5 h-5 w-5 shrink-0 accent-turquesa-escuro"
            />
            {d}
          </label>
        ))}
      </fieldset>

      <button type="submit" disabled={!tudo} className={botao("principal", "lg")}>
        Assinar e autorizar
      </button>
      <p className="ajuda text-center">
        {tudo ? "A assinatura eletrônica fica registrada com data, hora e IP." : "Marque as quatro declarações para assinar."}
      </p>
    </form>
  );
}
