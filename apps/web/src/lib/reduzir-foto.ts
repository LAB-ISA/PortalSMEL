import { nomeJpeg, planoDeReducao, podeSerFoto, QUALIDADE_JPEG } from "./foto-documento";

/**
 * Reduz a foto no navegador (até 2000 px, JPEG) antes do envio. PDF, imagem que o navegador não abre ou qualquer falha:
 * devolve o arquivo original, e a API decide.
 */
export async function reduzirFoto(arquivo: File): Promise<File> {
  if (!podeSerFoto(arquivo.type) || typeof createImageBitmap !== "function" || typeof document === "undefined") return arquivo;
  try {
    const imagem = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
    const plano = planoDeReducao(arquivo, { largura: imagem.width, altura: imagem.height });
    if (!plano) {
      imagem.close();
      return arquivo;
    }
    const canvas = document.createElement("canvas");
    canvas.width = plano.largura;
    canvas.height = plano.altura;
    const ctx = canvas.getContext("2d");
    if (!ctx) return arquivo;
    // Fundo branco: PNG com transparência não vira preto no JPEG.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, plano.largura, plano.altura);
    ctx.drawImage(imagem, 0, 0, plano.largura, plano.altura);
    imagem.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", QUALIDADE_JPEG));
    if (!blob) return arquivo;
    return new File([blob], nomeJpeg(arquivo.name), { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return arquivo;
  }
}

/**
 * Prepara o formulário de envio: a foto tirada pela câmera (campo `<nome>_camera`) entra no lugar do campo `<nome>`,
 * e toda foto passa por `reduzirFoto`.
 */
export async function prepararArquivos(dados: FormData): Promise<FormData> {
  const camera = new Map<string, File>();
  for (const [campo, valor] of dados.entries()) {
    if (campo.endsWith("_camera") && valor instanceof File && valor.size > 0) camera.set(campo.slice(0, -"_camera".length), valor);
  }
  const saida = new FormData();
  for (const [campo, valor] of dados.entries()) {
    if (campo.endsWith("_camera")) continue;
    if (!(valor instanceof File)) {
      saida.append(campo, valor);
      continue;
    }
    const escolhido = camera.get(campo) ?? valor;
    saida.append(campo, escolhido.size > 0 ? await reduzirFoto(escolhido) : escolhido);
  }
  return saida;
}
