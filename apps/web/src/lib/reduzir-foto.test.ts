import { describe, expect, it } from "vitest";
import { prepararArquivos } from "./reduzir-foto";

describe("prepararArquivos", () => {
  it("usa a foto da câmera no lugar do campo de arquivo vazio e tira o campo da câmera", async () => {
    const dados = new FormData();
    dados.append("id", "123");
    dados.append("arquivo", new File([], ""));
    dados.append("arquivo_camera", new File(["foto"], "camera.png", { type: "image/png" }));
    const saida = await prepararArquivos(dados);
    expect(saida.get("id")).toBe("123");
    expect((saida.get("arquivo") as File).name).toBe("camera.png");
    expect(saida.has("arquivo_camera")).toBe(false);
  });

  it("sem foto da câmera, mantém o arquivo escolhido (PDF não muda)", async () => {
    const dados = new FormData();
    dados.append("arquivo_rg", new File(["%PDF-1.4"], "rg.pdf", { type: "application/pdf" }));
    dados.append("arquivo_rg_camera", new File([], ""));
    const saida = await prepararArquivos(dados);
    expect((saida.get("arquivo_rg") as File).name).toBe("rg.pdf");
    expect([...saida.keys()]).toEqual(["arquivo_rg"]);
  });
});
