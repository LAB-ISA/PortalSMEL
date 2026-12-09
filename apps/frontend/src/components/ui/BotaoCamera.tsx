"use client";

import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";

/**
 * "Tirar foto": abre a câmera traseira direto (só em tela de toque; no computador fica o campo de arquivo). O campo
 * vai como `<nome>`; `prepararArquivos` (lib/reduzir-foto) troca o arquivo pela foto e reduz o tamanho.
 */
export function BotaoCamera({
  nome,
  descricao,
  aoEscolher,
  desativado,
  className,
}: {
  nome: string;
  descricao: string;
  aoEscolher?: (arquivo: File) => void;
  desativado?: boolean;
  className?: string;
}) {
  return (
    <label
      className={cx(
        botao("secundario", "sm"),
        "hidden cursor-pointer pointer-coarse:inline-flex has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-azul",
        desativado && "pointer-events-none opacity-60",
        className,
      )}
    >
      <input
        type="file"
        name={nome}
        accept="image/*"
        capture="environment"
        className="sr-only"
        disabled={desativado}
        aria-label={`Tirar foto: ${descricao}`}
        onChange={(e) => {
          const arquivo = e.currentTarget.files?.[0];
          if (!arquivo) return;
          if (aoEscolher) aoEscolher(arquivo);
          else e.currentTarget.form?.requestSubmit();
        }}
      />
      <Icone nome="camera" tamanho={16} /> Tirar foto
    </label>
  );
}
