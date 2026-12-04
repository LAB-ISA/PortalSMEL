"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { lerInstagram, urlInstagram } from "@/lib/redes";

/**
 * Cadastro do Instagram da Secretaria. Protótipo: salvar confere o perfil e marca como pronto para publicar;
 * o envio à API entra em `salvar`.
 */
export function FormularioRedes({ instagramAtual }: { instagramAtual?: string }) {
  const [entrada, setEntrada] = useState(instagramAtual ? `@${instagramAtual}` : "");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const lido = lerInstagram(entrada);
  const previa = "usuario" in lido ? lido.usuario : undefined;

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    if ("erro" in lido) {
      setErro(lido.erro);
      setAviso("");
      return;
    }
    setErro("");
    // Quando a API existir: enviar { instagram: lido.usuario ?? null } (PUT /admin/redes).
    setAviso(lido.usuario ? `Instagram @${lido.usuario} pronto para publicar.` : "Instagram removido. O site não vai mostrar Instagram.");
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <p className="flex items-start gap-3 rounded-3xl border border-amarelo bg-amarelo/15 p-4 text-sm text-tinta">
        <Icone nome="alerta" tamanho={20} className="mt-0.5 shrink-0" />
        <span>
          <strong>Protótipo.</strong> O perfil já é conferido aqui; a publicação no site é ligada quando o servidor estiver pronto.
        </span>
      </p>

      <form onSubmit={salvar} noValidate className="flex flex-col gap-4 rounded-3xl border border-linha bg-white p-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="instagram" className="rotulo">
            Instagram da Secretaria
          </label>
          <input
            id="instagram"
            className="campo"
            placeholder="@perfil ou instagram.com/perfil"
            value={entrada}
            aria-invalid={Boolean(erro)}
            aria-describedby="instagram-ajuda"
            onChange={(e) => {
              setEntrada(e.target.value);
              setErro("");
              setAviso("");
            }}
          />
          <p id="instagram-ajuda" className={cx("text-sm", erro ? "font-semibold text-pink-profundo" : "text-tinta-3")}>
            {erro || "Pode colar o link do perfil ou digitar só o @."}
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

        <button type="submit" className={cx(botao("principal"), "self-start")}>
          <Icone nome="check" tamanho={18} />
          Salvar
        </button>
        <p role="status" className={cx("text-sm font-semibold text-verde-escuro", !aviso && "sr-only")}>
          {aviso}
        </p>
      </form>
    </div>
  );
}
