"use server";

import type { MatriculaCriada } from "@festival-de-verao/shared-types";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";
import { destinoSeguro } from "@/lib/destino";
import type { EstadoFormulario } from "@/lib/formulario";
import { urlSessaoExpirada } from "@/lib/rota-protegida";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Matricula a pessoa logada ("eu") ou um dependente dela. Vaga, idade e duplicidade são conferidas na API. */
export async function matricular(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const volta = destinoSeguro(String(dados.get("volta") ?? ""));
  const turmaId = String(dados.get("turmaId") ?? "");
  const aluno = String(dados.get("aluno") ?? "");
  if (!UUID.test(turmaId)) return { erro: "Não foi possível ler o formulário. Recarregue a página." };
  if (aluno !== "eu" && !UUID.test(aluno)) return { erro: "Escolha quem vai fazer as aulas." };

  const token = await lerToken("usuario");
  if (!token) redirect(urlSessaoExpirada("usuario", volta));

  let criada: MatriculaCriada;
  try {
    criada = await api<MatriculaCriada>("/matriculas", {
      metodo: "POST",
      token,
      corpo: aluno === "eu" ? { turmaId } : { turmaId, dependenteId: aluno },
    });
  } catch (e) {
    if (e instanceof ErroApi) {
      if (e.status === 401) redirect(urlSessaoExpirada("usuario", volta));
      return { erro: e.message, valores: { aluno } };
    }
    throw e;
  }
  // Vagas e fila da turma aparecem na página do projeto.
  updateTag("projetos");
  redirect(`/minha-conta/matriculas/${encodeURIComponent(criada.id)}`);
}
