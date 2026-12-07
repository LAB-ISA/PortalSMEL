"use server";

import { redirect } from "next/navigation";
import { limparSessao } from "@/lib/api/sessao";

export async function sair(): Promise<void> {
  await limparSessao("usuario");
  redirect("/");
}
