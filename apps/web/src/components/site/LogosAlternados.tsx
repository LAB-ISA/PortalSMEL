"use client";

import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";

type Logo = { src: string; largura: number; altura: number; classe: string; branco?: Omit<Logo, "branco"> };

/**
 * Para fundo claro (cabeçalho): Prefeitura colorida e Secretaria em marinho. Cada uma traz a versão
 * branca oficial, usada quando o cabeçalho está sobre a foto do topo da home.
 */
const logosClaros: Logo[] = [
  {
    src: "/marca/prefeitura-saquarema.png",
    largura: 1000,
    altura: 338,
    classe: "h-9 md:h-11",
    branco: { src: "/marca/prefeitura-saquarema-branca.png", largura: 377, altura: 396, classe: "h-11 md:h-12" },
  },
  {
    src: "/marca/secretaria-esporte-lazer.png",
    largura: 1704,
    altura: 428,
    classe: "h-10 md:h-12",
    branco: { src: "/marca/secretaria-esporte-lazer-branca.png", largura: 1704, altura: 428, classe: "h-10 md:h-12" },
  },
  {
    src: "/marca/smgs.png",
    largura: 2178,
    altura: 667,
    classe: "h-10 md:h-12",
    branco: { src: "/marca/smgs-branca.png", largura: 2178, altura: 667, classe: "h-10 md:h-12" },
  },
  {
    src: "/marca/labisa.png",
    largura: 1252,
    altura: 353,
    classe: "h-10 md:h-11",
    branco: { src: "/marca/labisa-branca.png", largura: 1252, altura: 353, classe: "h-10 md:h-11" },
  },
];

/** Para fundo escuro (rodapé): as marcas na versão para fundo escuro. */
const logosEscuros: Logo[] = [
  { src: "/marca/prefeitura-saquarema-branca.png", largura: 377, altura: 396, classe: "h-16" },
  { src: "/marca/secretaria-esporte-lazer-branca.png", largura: 1704, altura: 428, classe: "h-14 sm:h-16" },
  { src: "/marca/smgs-branca.png", largura: 2178, altura: 667, classe: "h-14 sm:h-16" },
  { src: "/marca/labisa-branca.png", largura: 1252, altura: 353, classe: "h-12 sm:h-14" },
];

const consultaMovimento = "(prefers-reduced-motion: reduce)";

function assinarMovimento(aviso: () => void) {
  const mq = window.matchMedia(consultaMovimento);
  mq.addEventListener("change", aviso);
  return () => mq.removeEventListener("change", aviso);
}

/**
 * Marca do cabeçalho e do rodapé: alterna os logos da Prefeitura, da Secretaria de Esporte e Lazer, da Secretaria de
 * Governança e Sustentabilidade (SMGS) e do LabISA a cada 5 segundos, como no portal do MEI de Saquarema.
 * Todos ficam sempre carregados; só a opacidade muda (o que sai esmaece primeiro, o próximo
 * aparece logo depois), para a troca ser contínua e sem piscar.
 */
export function LogosAlternados({ escuro = false, sobreFoto = false }: { escuro?: boolean; sobreFoto?: boolean }) {
  const logos = escuro ? logosEscuros : logosClaros;
  const [atual, setAtual] = useState(0);
  const semMovimento = useSyncExternalStore(
    assinarMovimento,
    () => window.matchMedia(consultaMovimento).matches,
    () => false,
  );

  useEffect(() => {
    const intervalo = setInterval(() => setAtual((i) => (i + 1) % logos.length), 5000);
    return () => clearInterval(intervalo);
  }, [logos.length]);

  return (
    <span
      className={escuro ? "relative flex h-16 w-[224px] items-center sm:w-[256px]" : "relative flex h-12 w-[160px] items-center md:w-[192px]"}
      aria-hidden
    >
      {logos.map((logo, i) => {
        const visivel = i === atual;
        // Sobre a foto, a versão branca toma o lugar da colorida (troca rápida, junto com o fundo do cabeçalho).
        const versoes = logo.branco
          ? [
              { ...logo, mostrar: !sobreFoto },
              { ...logo.branco, mostrar: sobreFoto },
            ]
          : [{ ...logo, mostrar: true }];
        return (
          <span
            key={logo.src}
            className="absolute inset-0 flex items-center"
            style={{
              opacity: visivel ? 1 : 0,
              transform: visivel || semMovimento ? "none" : "translateY(6px)",
              transition: semMovimento
                ? "none"
                : `opacity 900ms ease-in-out ${visivel ? "450ms" : "0ms"}, transform 1100ms ease-out ${visivel ? "450ms" : "0ms"}`,
            }}
          >
            {versoes.map((v) => (
              <Image
                key={v.src}
                src={v.src}
                alt=""
                width={v.largura}
                height={v.altura}
                priority={!escuro}
                className={`absolute left-0 w-auto max-w-full ${v.classe}`}
                style={{ opacity: v.mostrar ? 1 : 0, transition: semMovimento ? "none" : "opacity 300ms ease-out" }}
              />
            ))}
          </span>
        );
      })}
    </span>
  );
}
