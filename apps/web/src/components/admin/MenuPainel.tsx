import { Suspense } from "react";
import { BarraLateral, type AreaMenu } from "@/components/admin/BarraLateral";
import { UsuarioPainel, UsuarioPainelCarregando } from "@/components/admin/UsuarioPainel";
import { exigirAdmin } from "@/lib/api/admin";
import { listarEventosAdmin, listarProjetosAdmin } from "@/lib/api/painel";
import { buscarPendenciasEventos } from "@/lib/api/painel-festival";
import { ordenarEventos } from "@/lib/portal";

/**
 * Menu do painel com os eventos e projetos da API e contadores reais de documentos e fila.
 */
export async function MenuPainel() {
  const { admin, token } = await exigirAdmin();
  // Projetos são só da equipe do site: o gestor de modalidade não tem acesso a eles.
  const ehAdmin = admin.role === "ADMIN";
  const [eventos, projetos, pendencias] = await Promise.all([
    listarEventosAdmin(token),
    ehAdmin ? listarProjetosAdmin(token) : Promise.resolve([]),
    buscarPendenciasEventos(token).catch(() => []),
  ]);
  const pendenciasPorEvento = new Map(pendencias.map((p) => [p.eventoSlug, p]));
  const menuEventos: AreaMenu[] = ordenarEventos(eventos).map((e) => {
    const p = pendenciasPorEvento.get(e.slug);
    return {
      slug: e.slug,
      nome: `${e.nome} ${e.edicao}`,
      cor: e.identidade?.corPrincipal,
      contadores: {
        documentos: p?.documentosPendentes ?? 0,
        espera: p?.listaEspera ?? 0,
      },
    };
  });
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
      somenteDocumentos={!ehAdmin}
    />
  );
}
