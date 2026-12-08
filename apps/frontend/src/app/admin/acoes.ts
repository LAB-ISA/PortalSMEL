"use server";

import { redirect } from "next/navigation";
import { limparSessao } from "@/lib/api/sessao";

export async function sairAdmin(): Promise<void> {
  await limparSessao("admin");
  redirect("/entrar");
}
