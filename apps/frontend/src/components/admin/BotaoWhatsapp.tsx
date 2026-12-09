import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { linkWhatsappPara } from "@/lib/whatsapp";

/**
 * Abre o WhatsApp com a mensagem pronta (wa.me); quem envia é a organização, a partir do próprio WhatsApp.
 * Sem telefone que sirva para WhatsApp, não mostra nada.
 */
export function BotaoWhatsapp({
  telefone,
  mensagem,
  rotulo = "Chamar no WhatsApp",
  className,
}: {
  telefone: string | null | undefined;
  mensagem: string;
  rotulo?: string;
  className?: string;
}) {
  const href = linkWhatsappPara(telefone, mensagem);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cx(botao("secundario", "sm"), className)}>
      <Icone nome="whatsapp" tamanho={16} /> {rotulo}
      <span className="sr-only"> (abre o WhatsApp em outra aba)</span>
    </a>
  );
}
