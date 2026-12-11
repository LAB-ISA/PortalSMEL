"use client";

import { useActionState, useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";
import { lerInstagram, urlInstagram } from "@/lib/redes";
import { salvarRedes } from "@/app/admin/(painel)/acoes-conteudo";

/** Cadastro do Instagram da Secretaria. Vazio = o site não mostra Instagram. */
export function FormularioRedes({ instagramAtual }: { instagramAtual?: string }) {
  const [estado, enviar, enviando] = useActionState(salvarRedes, estadoInicial);
  const [entrada, setEntrada] = useState(instagramAtual ? `@${instagramAtual}` : "");
  const [editou, setEditou] = useState(false);
  const lido = lerInstagram(entrada);
  const previa = "usuario" in lido ? lido.usuario : undefined;
  const erro = editou ? undefined : estado.erro;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <form
        action={(form) => {
          setEditou(false);
          return enviar(form);
        }}
        className="flex flex-col gap-4 cartao p-5"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="instagram" className="rotulo">
            Instagram da Secretaria
          </label>
          <input
            id="instagram"
            name="instagram"
            className="campo"
            placeholder="@perfil ou instagram.com/perfil"
            value={entrada}
            aria-invalid={Boolean(erro)}
            aria-describedby="instagram-ajuda"
            onChange={(e) => {
              setEntrada(e.target.value);
              setEditou(true);
            }}
          />
          <p id="instagram-ajuda" className={cx("text-sm", erro ? "font-semibold text-pink-profundo" : "text-tinta-3")}>
            {erro || "Pode colar o link do perfil ou digitar só o @. Deixe vazio para o site não mostrar Instagram."}
          </p>
        </div>

        {previa && (
          <p className="text-sm text-tinta-2">
            O site vai mostrar:{" "}
            <a href={urlInstagram(previa)} target="_blank" rel="noopener noreferrer" className="font-semibold text-azul underline-offset-4 hover:underline">
              @{previa}
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          </p>
        )}

        <button type="submit" disabled={enviando} className={cx(botao("principal"), "self-start")}>
          <Icone nome="check" tamanho={18} />
          {enviando ? "Salvando…" : "Salvar"}
        </button>
        <p role="status" className={cx("text-sm font-semibold text-verde-escuro", (editou || !estado.mensagem) && "sr-only")}>
          {editou ? "" : estado.mensagem}
        </p>
      </form>
    </div>
  );
}
