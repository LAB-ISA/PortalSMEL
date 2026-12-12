import { Icone } from "@/components/ui/Icone";
import { adminAtual } from "@/lib/api/admin";

/**
 * Faixa da emergência: aparece em todas as telas do painel enquanto a API estiver com PAINEL_CODIGO_EMAIL=desligado
 * (login só com senha). Some sozinha quando a variável sai.
 */
export async function AvisoCodigoDesligado() {
  const admin = await adminAtual();
  if (admin?.codigoEmailDesligado !== true) return null;
  return (
    <div role="status" className="flex items-start gap-2 rounded-2xl border-2 border-amarelo bg-amarelo-claro p-4 text-sm font-semibold text-tinta">
      <Icone nome="alerta" className="mt-0.5 shrink-0" />
      <p>
        A confirmação por código no e-mail está desligada temporariamente. Qualquer pessoa com a sua senha consegue entrar.
        Avise a TI se você não pediu isso.
      </p>
    </div>
  );
}
