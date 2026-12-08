import { Suspense } from "react";
import { BarraLateral, type AreaMenu } from "@/components/admin/BarraLateral";
import { UsuarioPainel, UsuarioPainelCarregando } from "@/components/admin/UsuarioPainel";
import { doEvento } from "@/lib/admin";
import { exigirAdmin } from "@/lib/api/admin";
import { listarEventosAdmin, listarProjetosAdmin } from "@/lib/api/painel";
import { documentosAnalise, listaEspera } from "@/lib/dados";
import { ordenarEventos } from "@/lib/portal";

/**
 * Menu do painel com os eventos e projetos da API. O menu muda conforme o evento ou projeto aberto; aqui vão os
 * nomes e os contadores de cada um (documentos e fila ainda de exemplo até a etapa 5).
 */
export async function MenuPainel() {
  const { token } = await exigirAdmin();
  const [eventos, projetos] = await Promise.all([listarEventosAdmin(token), listarProjetosAdmin(token)]);
  const menuEventos: AreaMenu[] = ordenarEventos(eventos).map((e) => ({
    slug: e.slug,
    nome: `${e.nome} ${e.edicao}`,
    cor: e.identidade?.corPrincipal,
    contadores: {
      documentos: doEvento(documentosAnalise, e).filter((d) => d.status === "em_analise").length,
      espera: doEvento(listaEspera, e).length,
    },
  }));
  const menuProjetos: AreaMenu[] = projetos.map((p) => ({ slug: p.slug, nome: p.nome }));

  return (
    <BarraLateral
      usuario={
        <Suspense fallback={<UsuarioPainelCarregando />}>
          <UsuarioPainel />
        </Suspense>
      }
      eventos={menuEventos}
      projetos={menuProjetos}
    />
  );
}
