"use client";

import { useActionState } from "react";
import { salvarAlbumEvento } from "@/app/admin/(painel)/acoes-galeria";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

/** Link do álbum completo (Google Fotos, Flickr, Drive). Vazio tira o botão do site. */
export function FormularioAlbum({ eventoId, albumUrl }: { eventoId: string; albumUrl: string | null }) {
  const [estado, salvar, salvando] = useActionState(salvarAlbumEvento, estadoInicial);
  return (
    <form action={salvar} className="cartao flex flex-col gap-3 p-5">
      <input type="hidden" name="eventoId" value={eventoId} />
      <label htmlFor="album-url" className="rotulo">
        Álbum completo
      </label>
      <input
        id="album-url"
        name="albumUrl"
        type="url"
        maxLength={300}
        defaultValue={estado.valores?.albumUrl ?? albumUrl ?? ""}
        placeholder="https://photos.app.goo.gl/..."
        className="campo"
        aria-describedby="album-url-ajuda"
        aria-invalid={Boolean(estado.erro)}
      />
      <p id="album-url-ajuda" className={cx("text-sm", estado.erro ? "font-semibold text-pink-profundo" : "text-tinta-3")}>
        {estado.erro ?? "Link para a cobertura completa do fotógrafo. Deixe vazio para tirar o botão do site."}
      </p>
      <button type="submit" disabled={salvando} className={cx(botao("principal"), "self-start")}>
        {salvando ? "Salvando…" : "Salvar link"}
      </button>
      {estado.mensagem && (
        <p role="status" className="text-sm font-semibold text-verde-escuro">
          {estado.mensagem}
        </p>
      )}
    </form>
  );
}
