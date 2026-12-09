"use client";

import Link from "next/link";
import { useActionState } from "react";
import { definirGestorModalidade } from "@/app/admin/(painel)/acoes-conteudo";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

interface Props {
  modalidadeId: string;
  /** Gestor atual (null = nenhum). */
  atual: string | null;
  /** Gestores ativos, e o atual mesmo se estiver desativado, para não sumir da lista. */
  gestores: { id: string; nome: string; ativo: boolean }[];
}

/** Escolha de quem cuida da modalidade. Só a administração geral vê este formulário. */
export function FormularioGestorModalidade({ modalidadeId, atual, gestores }: Props) {
  const [estado, enviar, enviando] = useActionState(definirGestorModalidade, estadoInicial);
  return (
    <form action={enviar} aria-labelledby="titulo-gestor-modalidade" className="flex max-w-3xl flex-col gap-4 cartao p-5">
      <h2 id="titulo-gestor-modalidade" className="text-lg font-bold">
        Quem cuida desta modalidade
      </h2>
      <input type="hidden" name="id" value={modalidadeId} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="coordenadorId" className="rotulo">
          Gestor da modalidade
        </label>
        <select id="coordenadorId" name="coordenadorId" defaultValue={atual ?? ""} className="campo" aria-describedby="ajuda-gestor">
          <option value="">Ninguém (só a administração geral)</option>
          {gestores.map((g) => (
            <option key={g.id} value={g.id}>
              {g.nome}
              {g.ativo ? "" : " (desativado)"}
            </option>
          ))}
        </select>
        <p id="ajuda-gestor" className="ajuda">
          O gestor vê e analisa os documentos e as inscrições só desta modalidade.{" "}
          <Link href="/admin/gestores" className="font-semibold text-azul underline">
            Cadastrar gestor
          </Link>
        </p>
      </div>
      {(estado.erro || estado.mensagem) && (
        <p
          role={estado.erro ? "alert" : "status"}
          className={cx(
            "flex items-center gap-2 rounded-xl border-2 p-3 text-sm font-semibold",
            estado.erro ? "border-pink-escuro bg-pink-claro text-pink-profundo" : "border-turquesa bg-turquesa-claro text-turquesa-profundo",
          )}
        >
          <Icone nome={estado.erro ? "alerta" : "check"} /> {estado.erro ?? estado.mensagem}
        </p>
      )}
      <button type="submit" disabled={enviando} className={cx(botao("principal"), "self-start")}>
        <Icone nome="check" tamanho={18} /> {enviando ? "Salvando…" : "Salvar gestor"}
      </button>
    </form>
  );
}
