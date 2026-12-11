"use server";

import type { MensagemApi } from "@festival-de-verao/shared-types";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";
import { dataBrParaIso, validarCadastro, validarCpf } from "@/lib/conta";
import type { EstadoFormulario } from "@/lib/formulario";
import { LIMITE_ARQUIVOS_AUTORIZACAO } from "@/lib/inscricao";
import { urlSessaoExpirada } from "@/lib/rota-protegida";

const texto = (dados: FormData, campo: string) => String(dados.get(campo) ?? "").trim();
const caminhoConvite = (convite: string) => `/convite?token=${encodeURIComponent(convite)}`;

function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroApi) return e.message;
  throw e;
}

/** Quem já tem conta (e está logado) entra na equipe pelo link. */
export async function entrarNaEquipe(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const convite = texto(dados, "convite");
  const camiseta = texto(dados, "camiseta");
  const token = await lerToken("usuario");
  if (!token) redirect(`/entrar?volta=${encodeURIComponent(caminhoConvite(convite))}`);

  let inscricaoId: string;
  try {
    ({ inscricaoId } = await api<{ inscricaoId: string }>(`/convites/${encodeURIComponent(convite)}/entrar`, {
      metodo: "POST",
      token,
      corpo: camiseta ? { camiseta } : {},
    }));
  } catch (e) {
    if (e instanceof ErroApi && e.status === 401) redirect(urlSessaoExpirada("usuario", caminhoConvite(convite)));
    return { erro: mensagemDeErro(e) };
  }
  redirect(`/minha-conta/inscricoes/${encodeURIComponent(inscricaoId)}`);
}

/** Quem não tem conta cria ali mesmo e já entra na equipe; depois confirma o e-mail para poder entrar no site. */
export async function cadastrarNaEquipe(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const convite = texto(dados, "convite");
  const campos = {
    nome: texto(dados, "nome"),
    email: texto(dados, "email"),
    cpf: texto(dados, "cpf"),
    nascimento: texto(dados, "nascimento"),
    senha: String(dados.get("senha") ?? ""),
  };
  const camiseta = texto(dados, "camiseta");
  const erros: Record<string, string> = { ...validarCadastro(campos) };
  const termos = dados.get("termos") === "on" ? "on" : "";
  if (!termos) erros.termos = "Aceite os termos para continuar.";
  const valores = { nome: campos.nome, email: campos.email, cpf: campos.cpf, nascimento: campos.nascimento, camiseta, termos };
  if (Object.keys(erros).length > 0) return { erros, email: campos.email, valores };

  try {
    const { message } = await api<MensagemApi>(`/convites/${encodeURIComponent(convite)}/cadastro`, {
      metodo: "POST",
      corpo: {
        nomeCompleto: campos.nome,
        email: campos.email,
        cpf: campos.cpf,
        dataNascimento: dataBrParaIso(campos.nascimento),
        senha: campos.senha,
        aceiteTermos: true,
        ...(camiseta ? { camiseta } : {}),
      },
    });
    return { ok: true, email: campos.email, mensagem: message };
  } catch (e) {
    return { erro: mensagemDeErro(e), email: campos.email, valores };
  }
}

const ACEITES = ["aceiteParticipacao", "aceiteRegulamento", "aceiteCondicao", "aceiteAtendimento"] as const;

/** Responsável legal autoriza o menor (sem conta) e, se quiser, já manda os documentos dele. */
export async function autorizarMenor(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const link = texto(dados, "link");
  const campos = { nome: texto(dados, "nome"), cpf: texto(dados, "cpf"), parentesco: texto(dados, "parentesco"), camiseta: texto(dados, "camiseta") };
  if (ACEITES.some((a) => dados.get(a) !== "on")) return { erro: "Marque as quatro declarações para autorizar.", valores: campos };
  if (!validarCpf(campos.cpf)) return { erro: "Informe um CPF válido.", valores: campos };

  const arquivos = [...dados.entries()].filter(
    (par): par is [string, File] => par[0].startsWith("arquivo_") && par[1] instanceof File && par[1].size > 0,
  );
  const total = arquivos.reduce((soma, [, f]) => soma + f.size, 0);
  if (total > LIMITE_ARQUIVOS_AUTORIZACAO) {
    return { erro: "Os arquivos somam mais de 10 MB. Envie fotos menores ou deixe algum para quem fez a inscrição enviar.", valores: campos };
  }

  const corpo = new FormData();
  corpo.set("nome", campos.nome);
  corpo.set("cpf", campos.cpf);
  corpo.set("parentesco", campos.parentesco);
  if (campos.camiseta) corpo.set("camiseta", campos.camiseta);
  for (const a of ACEITES) corpo.set(a, "true");
  for (const [campo, arquivo] of arquivos) corpo.set(campo, arquivo, arquivo.name);

  try {
    const { message } = await api<MensagemApi>(`/autorizacoes/${encodeURIComponent(link)}`, { metodo: "POST", corpo });
    return { ok: true, mensagem: message };
  } catch (e) {
    return { erro: mensagemDeErro(e), valores: campos };
  }
}
