import "server-only";
import type { PrivacidadePublica } from "@festival-de-verao/shared-types";
import { cacheLife, cacheTag } from "next/cache";
import { api } from "./cliente";

/** Prazo padrão da API, usado só se ela não responder: a política continua aparecendo. */
const PADRAO: PrivacidadePublica = { diasRetencaoDocumentos: 90 };

/**
 * Números da política de privacidade vindos da configuração da API (o prazo para apagar documentos). Quem chama
 * precisa ter feito `await connection()` antes: nada daqui roda no build.
 */
export async function buscarPrivacidade(): Promise<PrivacidadePublica> {
  "use cache";
  cacheLife("hours");
  cacheTag("privacidade");
  try {
    return await api<PrivacidadePublica>("/privacidade", { emCache: true });
  } catch {
    return PADRAO;
  }
}
