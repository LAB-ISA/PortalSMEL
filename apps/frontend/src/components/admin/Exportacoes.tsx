"use client";

import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao } from "@/lib/estilos";

const relatorios = [
  { id: "inscritos", titulo: "Inscritos por categoria", texto: "Nome, CPF, idade, cidade, equipe e situação." },
  { id: "checkin", titulo: "Lista de check-in", texto: "Uma página por prova, com protocolo e espaço para assinatura." },
  { id: "documentos", titulo: "Documentos pendentes", texto: "Quem ainda precisa enviar ou reenviar arquivos." },
  { id: "espera", titulo: "Lista de espera", texto: "Fila de cada categoria lotada, por ordem de chegada." },
  { id: "menores", titulo: "Menores e responsáveis", texto: "Atletas menores, responsáveis e situação da autorização." },
];

const formatos = ["CSV", "Excel", "PDF"] as const;

export function Exportacoes() {
  const [gerando, setGerando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  function gerar(titulo: string, formato: string) {
    const chave = `${titulo}-${formato}`;
    setGerando(chave);
    setAviso(null);
    setTimeout(() => {
      setGerando(null);
      setAviso(`“${titulo}” em ${formato} pronto. No protótipo nenhum arquivo é baixado.`);
    }, 700);
  }

  return (
    <section aria-labelledby="titulo-exportar" className="flex flex-col gap-4 rounded-3xl border border-linha bg-white p-5">
      <div className="flex flex-col gap-0.5">
        <h2 id="titulo-exportar" className="text-lg font-bold">
          Exportar
        </h2>
        <p className="text-sm text-tinta-3">Os arquivos respeitam os filtros escolhidos no topo da página.</p>
      </div>
      <div aria-live="polite">
        {aviso && (
          <p className="flex items-center gap-3 rounded-2xl border-2 border-turquesa bg-turquesa-claro p-3 text-sm font-semibold text-turquesa-profundo">
            <Icone nome="check" /> {aviso}
          </p>
        )}
      </div>
      <ul className="flex flex-col divide-y divide-linha">
        {relatorios.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <Icone nome="documento" className="mt-0.5 shrink-0 text-pink-escuro" />
              <div className="flex flex-col">
                <span className="font-bold">{r.titulo}</span>
                <span className="text-sm text-tinta-3">{r.texto}</span>
              </div>
            </div>
            <div className="flex gap-2">
              {formatos.map((f) => {
                const ocupado = gerando === `${r.titulo}-${f}`;
                return (
                  <button key={f} type="button" disabled={!!gerando} onClick={() => gerar(r.titulo, f)} className={botao("secundario", "sm")}>
                    {ocupado ? <Icone nome="relogio" tamanho={16} /> : <Icone nome="baixar" tamanho={16} />}
                    {f}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
