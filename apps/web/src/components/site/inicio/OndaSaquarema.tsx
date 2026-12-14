import { cx } from "@/lib/estilos";

/*
 * Borda em ondas no pé do topo da home, feita com as duas ondas oficiais do rodapé da Prefeitura
 * (onda-rodape-fundo e onda-rodape-frente, do manual de identidade). Cada onda é um ladrilho que se repete
 * na horizontal; a faixa anda exatamente um ladrilho e recomeça, então a emenda não aparece.
 * A onda de trás é no azul da Prefeitura; a da frente tem a cor da seção de baixo (branco), para a foto "desaguar" na página.
 * Quem pede menos movimento vê as ondas paradas (globals.css).
 * Fora do topo (divisória entre seções) dá para trocar a cor da frente pela da seção de baixo, como na página do Festival.
 */
/** Onda de trás na cor pedida (hex sem #). O padrão é o azul da Prefeitura; o Festival usa o rosa dele. */
const ondaFundo = (cor = "2f6fb3") =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 40' preserveAspectRatio='none'%3E%3Cpath d='M0 16 C60 0 120 0 180 16 S300 32 360 16 V40 H0Z' fill='%23${cor}'/%3E%3C/svg%3E")`;
/** Onda da frente na cor da seção de baixo (hex sem #). O padrão é branco. */
const ondaFrente = (cor = "ffffff") =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 40' preserveAspectRatio='none'%3E%3Cpath d='M0 24 C40 12 80 12 120 24 S200 36 240 24 V40 H0Z' fill='%23${cor}'/%3E%3C/svg%3E")`;

type Cores = { corFundo?: string; corFrente?: string };

const camadas = ({ corFundo, corFrente }: Cores) => [
  // A onda de trás para 3 px antes do pé: lá embaixo só a da frente aparece, e a borda meio transparente dela
  // (zoom ou escala fracionada) não mistura o azul de trás num fio escuro.
  { imagem: ondaFundo(corFundo), largura: 720, classe: "opacity-50 onda-borda-reversa", duracao: "38s", recuo: "3px" },
  { imagem: ondaFrente(corFrente), largura: 480, classe: "", duracao: "26s", recuo: "0px" },
];

export function OndaSaquarema({ className, ...cores }: { className?: string } & Cores) {
  return (
    // -bottom-0.5: a onda passa 2 px do pé do topo (que corta o excesso). Com zoom ou escala de tela fracionada (90%, 110%,
    // 125%), a última linha da onda sai meio transparente e deixava aparecer a cor do topo como um fio entre a onda e a página.
    <div aria-hidden className={cx("pointer-events-none absolute inset-x-0 -bottom-0.5 h-16 overflow-hidden md:h-24", className)}>
      {camadas(cores).map((c) => (
        <span
          key={c.largura}
          className={cx("onda-borda absolute left-0 top-0", c.classe)}
          style={
            {
              right: `-${c.largura}px`,
              bottom: c.recuo,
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
