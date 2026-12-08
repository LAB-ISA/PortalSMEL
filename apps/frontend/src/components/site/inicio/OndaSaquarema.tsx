import { cx } from "@/lib/estilos";

/*
 * Borda em ondas no pé do topo da home, feita com as duas ondas oficiais do rodapé da Prefeitura
 * (onda-rodape-fundo e onda-rodape-frente, do manual de identidade). Cada onda é um ladrilho que se repete
 * na horizontal; a faixa anda exatamente um ladrilho e recomeça, então a emenda não aparece.
 * A onda de trás é no azul da Prefeitura; a da frente tem a cor da seção de baixo (branco), para a foto "desaguar" na página.
 * Quem pede menos movimento vê as ondas paradas (globals.css).
 * Fora do topo (divisória entre seções) dá para trocar a cor da frente pela da seção de baixo e pôr uma
 * terceira onda no meio, como na página do Festival.
 */
/** Onda de trás na cor pedida (hex sem #). O padrão é o azul da Prefeitura; o Festival usa o rosa dele. */
const ondaFundo = (cor = "2f6fb3") =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 40' preserveAspectRatio='none'%3E%3Cpath d='M0 16 C60 0 120 0 180 16 S300 32 360 16 V40 H0Z' fill='%23${cor}'/%3E%3C/svg%3E")`;
/** Onda da frente na cor da seção de baixo (hex sem #). O padrão é branco. */
const ondaFrente = (cor = "ffffff") =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 40' preserveAspectRatio='none'%3E%3Cpath d='M0 24 C40 12 80 12 120 24 S200 36 240 24 V40 H0Z' fill='%23${cor}'/%3E%3C/svg%3E")`;

type Cores = { corFundo?: string; corMeio?: string; corFrente?: string };

const camadas = ({ corFundo, corMeio, corFrente }: Cores) => [
  { imagem: ondaFundo(corFundo), largura: 720, classe: "opacity-50 onda-borda-reversa", duracao: "38s" },
  ...(corMeio ? [{ imagem: ondaFundo(corMeio), largura: 600, classe: "opacity-40 translate-y-1.5", duracao: "31s" }] : []),
  { imagem: ondaFrente(corFrente), largura: 480, classe: "", duracao: "26s" },
];

export function OndaSaquarema({ className, ...cores }: { className?: string } & Cores) {
  return (
    <div aria-hidden className={cx("pointer-events-none absolute inset-x-0 bottom-0 h-16 overflow-hidden md:h-24", className)}>
      {camadas(cores).map((c) => (
        <span
          key={c.largura}
          className={cx("onda-borda absolute inset-y-0 left-0", c.classe)}
          style={
            {
              right: `-${c.largura}px`,
              backgroundImage: c.imagem,
              backgroundRepeat: "repeat-x",
              backgroundSize: `${c.largura}px 100%`,
              backgroundPosition: "left bottom",
              "--ladrilho": `${c.largura}px`,
              "--duracao": c.duracao,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
