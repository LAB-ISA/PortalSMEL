"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { LIMITE_LEGENDA_FOTO, type FotoGaleriaAdmin } from "@festival-de-verao/shared-types";
import { editarFotoGaleria, removerFotoGaleria } from "@/app/admin/(painel)/acoes-galeria";
import { botao } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

/** Uma foto enviada: legenda e modalidade editáveis e Remover com confirmação. */
export function CartaoFotoAdmin({ foto, modalidades, podeGeral }: {
  foto: FotoGaleriaAdmin;
  modalidades: { id: string; nome: string }[];
  podeGeral: boolean;
}) {
  const [estado, salvar, salvando] = useActionState(editarFotoGaleria, estadoInicial);
  const [remocao, remover, removendo] = useActionState(removerFotoGaleria, estadoInicial);
  const [confirmando, setConfirmando] = useState(false);
  const id = `foto-${foto.id}`;

  return (
    <li className="cartao flex flex-col overflow-hidden">
      <div className="relative aspect-[4/3] bg-nevoa">
        <Image src={foto.miniatura} alt={foto.alt} fill unoptimized sizes="320px" className="object-cover" />
      </div>
      <form action={salvar} className="flex flex-col gap-2 p-3">
        <input type="hidden" name="id" value={foto.id} />
        <label htmlFor={`${id}-legenda`} className="text-xs font-semibold text-tinta-3">
          Legenda
        </label>
        <input id={`${id}-legenda`} name="legenda" defaultValue={foto.legenda ?? ""} maxLength={LIMITE_LEGENDA_FOTO} className="campo text-sm" />
        <label htmlFor={`${id}-modalidade`} className="text-xs font-semibold text-tinta-3">
          Modalidade
        </label>
        <select id={`${id}-modalidade`} name="modalidadeId" defaultValue={foto.modalidadeId ?? ""} className="campo text-sm">
          {podeGeral && <option value="">Geral (o evento todo)</option>}
          {modalidades.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
        <button type="submit" disabled={salvando} className={botao("secundario", "sm")}>
          {salvando ? "Salvando…" : "Salvar"}
        </button>
        {(estado.erro || estado.mensagem) && (
          <p role="status" className={estado.erro ? "text-xs font-semibold text-pink-profundo" : "text-xs font-semibold text-verde-escuro"}>
            {estado.erro ?? estado.mensagem}
          </p>
        )}
      </form>
      <form action={remover} className="flex flex-wrap gap-2 border-t border-linha p-3">
        <input type="hidden" name="id" value={foto.id} />
        {confirmando ? (
          <>
            <button type="submit" disabled={removendo} className={botao("perigo", "sm")}>
              {removendo ? "Removendo…" : "Confirmar remoção"}
            </button>
            <button type="button" onClick={() => setConfirmando(false)} className={botao("fantasma", "sm")}>
              Voltar
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirmando(true)} className={botao("fantasma", "sm")}>
            Remover
          </button>
        )}
        {remocao.erro && (
          <p role="alert" className="w-full text-xs font-semibold text-pink-profundo">
            {remocao.erro}
          </p>
        )}
      </form>
    </li>
  );
}
