"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const logos = [
  { src: "/marca/prefeitura-saquarema.png", largura: 1000, altura: 338, classe: "h-9 md:h-11" },
  { src: "/marca/secretaria-esporte-lazer.png", largura: 1704, altura: 428, classe: "h-10 md:h-12" },
];

/**
 * Marca do cabeçalho: alterna o logo da Prefeitura e o da Secretaria a cada 5 segundos (o que sai sobe e
 * some, o próximo entra por baixo), como no portal do MEI de Saquarema.
 */
export function LogosAlternados() {
  const [troca, setTroca] = useState(0);
  // O logo que sai só fica na página enquanto a animação de saída roda; depois é removido.
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    const intervalo = setInterval(() => {
      setTroca((t) => t + 1);
      setSaindo(true);
    }, 5000);
    return () => clearInterval(intervalo);
  }, []);

  useEffect(() => {
    if (!saindo) return;
    const fim = setTimeout(() => setSaindo(false), 500);
    return () => clearTimeout(fim);
  }, [saindo, troca]);

  const atual = troca % logos.length;
  const anterior = (troca - 1 + logos.length) % logos.length;

  return (
    <span className="relative flex h-12 w-[160px] items-center overflow-hidden md:w-[192px]" aria-hidden>
      {saindo && <Logo key={`sai-${troca}`} indice={anterior} classe="logo-sai" />}
      <Logo key={`entra-${troca}`} indice={atual} classe={troca > 0 ? "logo-entra" : ""} prioridade={troca === 0} />
    </span>
  );
}

function Logo({ indice, classe, prioridade = false }: { indice: number; classe: string; prioridade?: boolean }) {
  const logo = logos[indice];
  return (
    <Image
      src={logo.src}
      alt=""
      width={logo.largura}
      height={logo.altura}
      priority={prioridade}
      className={`absolute left-0 w-auto max-w-full ${logo.classe} ${classe}`}
    />
  );
}
