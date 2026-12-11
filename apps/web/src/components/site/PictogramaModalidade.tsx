import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { Modalidade } from "@/lib/tipos";
import { pictogramaModalidade } from "@/lib/visualModalidade";

/**
 * Ícone da modalidade. Usa o ícone do cofre como máscara, então pega a cor do texto (currentColor) como os outros ícones.
 * Sem ícone próprio, cai no ícone de traço da modalidade.
 */
export function PictogramaModalidade({
  modalidade,
  tamanho = 24,
  className,
}: {
  modalidade: Pick<Modalidade, "pictograma" | "icone">;
  tamanho?: number;
  className?: string;
}) {
  const src = pictogramaModalidade(modalidade);
  // O desenho dos ícones de traço ocupa cerca de 83% da caixa de 24 px; os do cofre foram recortados para ocupar 90%.
  // O ajuste deixa os dois tipos do mesmo tamanho na tela.
  if (!src) return <Icone nome={modalidade.icone} tamanho={Math.round(tamanho * 1.08)} traco={2} className={className} />;
  const mascara = `url(${src}) center / contain no-repeat`;
  return (
    <span
      aria-hidden
      className={cx("inline-block shrink-0 bg-current", className)}
      style={{ width: tamanho, height: tamanho, mask: mascara, WebkitMask: mascara }}
    />
  );
}
