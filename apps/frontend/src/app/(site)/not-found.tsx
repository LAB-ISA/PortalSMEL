import Link from "next/link";
import { TelaAviso } from "@/components/ui/Aviso";
import { botao } from "@/lib/estilos";

export default function NaoEncontrada() {
  return (
    <TelaAviso codigo="404" titulo="Página não encontrada" texto="O endereço pode ter mudado ou a página saiu do ar. Veja os eventos e projetos abertos ou volte ao início.">
      <Link href="/" className={botao("principal")}>
        Voltar ao início
      </Link>
      <Link href="/eventos" className={botao("secundario")}>
        Ver eventos
      </Link>
    </TelaAviso>
  );
}
