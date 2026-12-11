import Image from "next/image";

/** Marca da Secretaria de Esporte e Lazer no painel (logo oficial em marinho, para fundos claros). */
export function MarcaSecretaria({ complemento }: { complemento?: string }) {
  return (
    <span className="flex flex-col items-start gap-1.5">
      <Image
        src="/marca/secretaria-esporte-lazer.png"
        alt="Secretaria Municipal de Esporte e Lazer de Saquarema"
        width={1704}
        height={428}
        className="h-10 w-auto"
      />
      {complemento && <span className="text-xs font-semibold text-azul">{complemento}</span>}
    </span>
  );
}
