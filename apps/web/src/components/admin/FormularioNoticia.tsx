"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { LIMITE_DESCRICAO_FOTO, TIPOS_FOTO, validarFoto } from "@/lib/fotos";
import { estadoInicial } from "@/lib/formulario";
import type { Noticia } from "@/lib/tipos";
import { removerNoticia, salvarNoticia } from "@/app/admin/(painel)/acoes-conteudo";

/**
 * Cria ou edita uma notícia: título, data, resumo, texto (um parágrafo por linha em branco), evento ligado, se está
 * publicada e a foto. Remover pede confirmação.
 */
export function FormularioNoticia({
  inicial,
  eventos,
  avisoFoto,
}: {
  inicial?: Noticia;
  eventos: { id: string; slug: string; nome: string }[];
  /** A notícia foi criada, mas a foto não subiu. */
  avisoFoto?: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(salvarNoticia, estadoInicial);
  const [removido, remover, removendo] = useActionState(removerNoticia, estadoInicial);
  const [erroArquivo, setErroArquivo] = useState<string>();
  const v = estado.valores;
  const eventoAtual = eventos.find((e) => e.slug === inicial?.eventoSlug)?.id ?? "";
  const erro = estado.erro ?? removido.erro ?? (avisoFoto ? "A notícia foi criada, mas a foto não foi enviada. Escolha a foto de novo." : undefined);

  return (
    <div className="flex flex-col gap-6">
      {(erro || estado.mensagem) && (
        <p
          role={erro ? "alert" : "status"}
          className={cx(
            "flex items-center gap-3 rounded-2xl border-2 p-4 text-sm font-semibold",
            erro ? "border-pink-escuro bg-pink-claro text-pink-profundo" : "border-turquesa bg-turquesa-claro text-turquesa-profundo",
          )}
        >
          <Icone nome={erro ? "alerta" : "check"} /> {erro ?? estado.mensagem}
        </p>
      )}

      <form action={enviar} className="cartao grid gap-5 p-5 sm:p-6 md:grid-cols-2">
        {inicial && <input type="hidden" name="id" value={inicial.id} />}
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label htmlFor="n-titulo" className="rotulo">
            Título
          </label>
          <input id="n-titulo" name="titulo" required maxLength={200} className="campo" defaultValue={v?.titulo ?? inicial?.titulo} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="n-data" className="rotulo">
            Data
          </label>
          <input id="n-data" name="data" type="date" required className="campo" defaultValue={v?.data ?? inicial?.dataISO} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="n-evento" className="rotulo">
            Evento (opcional)
          </label>
          <select id="n-evento" name="eventoId" className="campo" defaultValue={v?.eventoId ?? eventoAtual}>
            <option value="">Nenhum</option>
            {eventos.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label htmlFor="n-resumo" className="rotulo">
            Resumo
          </label>
          <textarea id="n-resumo" name="resumo" rows={2} required maxLength={300} className="campo" defaultValue={v?.resumo ?? inicial?.resumo} />
        </div>
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label htmlFor="n-corpo" className="rotulo">
            Texto
          </label>
          <textarea
            id="n-corpo"
            name="corpo"
            rows={10}
            required
            minLength={20}
            className="campo"
            aria-describedby="n-corpo-ajuda"
            defaultValue={v?.corpo ?? inicial?.paragrafos.join("\n\n")}
          />
          <p id="n-corpo-ajuda" className="ajuda">
            Pelo menos 20 caracteres. Deixe uma linha em branco entre os parágrafos.
          </p>
        </div>

        <fieldset className="flex flex-col gap-3 md:col-span-2">
          <legend className="rotulo mb-1.5">Foto</legend>
          {inicial?.imagem && (
            <span className="relative block aspect-[16/10] w-full max-w-sm overflow-hidden rounded-xl bg-nevoa">
              <Image src={inicial.imagem} alt="Foto atual da notícia" fill sizes="384px" className="object-cover" />
            </span>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor="n-arquivo" className="text-sm font-semibold text-tinta">
              {inicial?.imagem ? "Trocar a foto" : "Escolher a foto"} (JPG, PNG ou WebP, até 5 MB, opcional)
            </label>
            <input
              id="n-arquivo"
              name="arquivo"
              type="file"
              accept={TIPOS_FOTO.join(",")}
              aria-invalid={Boolean(erroArquivo)}
              onChange={(e) => {
                const f = e.target.files?.[0];
                const problema = f ? validarFoto(f) : undefined;
                setErroArquivo(problema);
                if (problema) e.target.value = "";
              }}
              className="text-sm file:mr-3 file:min-h-10 file:rounded-full file:border-0 file:bg-azul-escuro file:px-4 file:font-semibold file:text-white"
            />
            {erroArquivo && <p className="text-sm font-semibold text-pink-profundo">{erroArquivo}</p>}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="n-descricao-foto" className="text-sm font-semibold text-tinta">
              Descrição da foto
            </label>
            <input id="n-descricao-foto" name="descricaoFoto" maxLength={LIMITE_DESCRICAO_FOTO} className="campo" defaultValue={v?.descricaoFoto} />
            <p className="ajuda">Obrigatória quando enviar foto. É lida por quem usa leitor de tela.</p>
          </div>
        </fieldset>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 md:col-span-2">
          <input type="checkbox" name="publicada" value="sim" defaultChecked={inicial?.publicada ?? false} className="h-5 w-5 accent-turquesa-escuro" />
          <span>
            <span className="font-semibold">Publicada</span>
            <span className="text-sm text-tinta-3"> · sem marcar, fica como rascunho e não aparece no site</span>
          </span>
        </label>

        <div className="flex flex-wrap justify-end gap-2 border-t border-linha pt-5 md:col-span-2">
          <Link href="/admin/noticias" className={botao("fantasma")}>
            Voltar
          </Link>
          <button type="submit" disabled={enviando} className={botao("principal")}>
            <Icone nome="check" tamanho={18} /> {enviando ? "Salvando…" : inicial ? "Salvar notícia" : "Criar notícia"}
          </button>
        </div>
      </form>

      {inicial && (
        <form
          action={remover}
          onSubmit={(e) => {
            if (!window.confirm(`Remover a notícia "${inicial.titulo}"? Isso não pode ser desfeito.`)) e.preventDefault();
          }}
          className="flex justify-end"
        >
          <input type="hidden" name="id" value={inicial.id} />
          <button type="submit" disabled={removendo} className={cx(botao("fantasma", "sm"), "text-pink-profundo")}>
            <Icone nome="lixo" tamanho={16} /> {removendo ? "Removendo…" : "Remover notícia"}
          </button>
        </form>
      )}
    </div>
  );
}
