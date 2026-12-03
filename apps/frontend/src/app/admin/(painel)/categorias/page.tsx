import type { Metadata } from "next";
import { GestaoCategorias } from "@/components/admin/GestaoCategorias";
import { modalidades } from "@/lib/dados";

export const metadata: Metadata = { title: "Categorias e vagas" };

export default function PaginaCategorias() {
  return <GestaoCategorias modalidade={modalidades[0]} />;
}
