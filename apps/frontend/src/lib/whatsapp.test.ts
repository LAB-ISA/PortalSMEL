import { describe, expect, it } from "vitest";
import { linkWhatsappPara, mensagemConvocacao, mensagemDocumentos, numeroWhatsapp } from "./whatsapp";

describe("numeroWhatsapp", () => {
  it("celular com DDD ganha o 55 e fica só com os dígitos", () => {
    expect(numeroWhatsapp("(22) 99876-5432")).toBe("5522998765432");
    expect(numeroWhatsapp("22998765432")).toBe("5522998765432");
    expect(numeroWhatsapp("022 99876 5432")).toBe("5522998765432");
  });
  it("aceita o número que já vem com +55", () => {
    expect(numeroWhatsapp("+55 (22) 99876-5432")).toBe("5522998765432");
    expect(numeroWhatsapp("5522998765432")).toBe("5522998765432");
  });
  it("celular antigo de 8 dígitos (10 no total) é aceito; telefone fixo não", () => {
    expect(numeroWhatsapp("(22) 9876-5432")).toBe("552298765432");
    expect(numeroWhatsapp("(22) 2651-1234")).toBeNull();
  });
  it("vazio, curto, sem DDD ou inventado não vira link", () => {
    expect(numeroWhatsapp(null)).toBeNull();
    expect(numeroWhatsapp(undefined)).toBeNull();
    expect(numeroWhatsapp("")).toBeNull();
    expect(numeroWhatsapp("99876-5432")).toBeNull();
    expect(numeroWhatsapp("(00) 99876-5432")).toBeNull();
    expect(numeroWhatsapp("(22) 89876-5432")).toBeNull(); // 11 dígitos sem o 9 depois do DDD
    expect(numeroWhatsapp("123456789012345")).toBeNull();
  });
});

describe("linkWhatsappPara", () => {
  it("endereço fixo do wa.me, número só com dígitos e texto codificado", () => {
    const link = linkWhatsappPara("(22) 99876-5432", "Olá & tchau? #1")!;
    expect(link).toBe("https://wa.me/5522998765432?text=Ol%C3%A1%20%26%20tchau%3F%20%231");
    expect(new URL(link).host).toBe("wa.me");
  });
  it("texto com tentativa de trocar de endereço continua codificado", () => {
    const link = linkWhatsappPara("22998765432", "https://evil.example/&text=x")!;
    expect(new URL(link).host).toBe("wa.me");
    expect(new URL(link).searchParams.get("text")).toBe("https://evil.example/&text=x");
  });
  it("sem número válido devolve null", () => {
    expect(linkWhatsappPara("abc", "oi")).toBeNull();
  });
});

describe("mensagemConvocacao", () => {
  it("chama pelo primeiro nome, diz a prova e o prazo", () => {
    const m = mensagemConvocacao({ nome: "Marina Costa", prova: "Surf · Open", ate: "12/12 às 18:30" });
    expect(m).toContain("Olá, Marina!");
    expect(m).toContain("Secretaria de Esporte e Lazer de Saquarema");
    expect(m).toContain("Surf · Open");
    expect(m).toContain("até 12/12 às 18:30");
  });
  it("sem nome, só cumprimenta", () => {
    expect(mensagemConvocacao({ nome: " ", prova: "Surf", ate: "12/12 às 18:30" })).toMatch(/^Olá!/);
  });
});

describe("mensagemDocumentos", () => {
  it("lista o que falta e o motivo da recusa", () => {
    const m = mensagemDocumentos({
      nome: "Theo Costa",
      protocolo: "FV-123",
      pendencias: [
        { tipo: "RG", motivo: "foto escura" },
        { tipo: "Comprovante de residência" },
      ],
    });
    expect(m).toContain("Olá, Theo!");
    expect(m).toContain("FV-123");
    expect(m).toContain("- RG (foto escura)");
    expect(m).toContain("- Comprovante de residência\n");
  });
  it("sem pendência, só pede contato sobre a inscrição", () => {
    const m = mensagemDocumentos({ nome: "Theo", protocolo: "FV-1", pendencias: [] });
    expect(m).toContain("FV-1");
    expect(m).not.toContain("- ");
  });
});
