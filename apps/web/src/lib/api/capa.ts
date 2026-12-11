import "server-only";
import type { ChaveFotoCapa } from "@festival-de-verao/shared-types";
import { FOTO_PADRAO } from "@/lib/fotos";
import { buscarFotosCapa } from "./conteudo";

/** Foto do topo de uma página: a que a organização enviou ou, sem ela, a padrão do site. */
export async function fotoDaPagina(chave: ChaveFotoCapa): Promise<string> {
  const fotos = await buscarFotosCapa();
  return fotos[chave]?.url || FOTO_PADRAO[chave];
}
