/**
 * WhatsApp só por botão: a organização clica, o WhatsApp abre com a mensagem pronta e a pessoa envia.
 * Nada de API, token ou fila (ver docs/operacao.md). O endereço é sempre wa.me; só o número (dígitos) e o texto
 * (codificado) variam, então dado de cidadão nunca muda o destino do link.
 */

/** Telefone brasileiro → só dígitos com 55; null se não puder ser WhatsApp (fixo, curto, DDD inválido). */
export function numeroWhatsapp(telefone: string | null | undefined): string | null {
  if (!telefone) return null;
  let d = telefone.replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 12 || d.length === 13) {
    if (!d.startsWith("55")) return null;
    d = d.slice(2);
  }
  if (!/^[1-9][1-9]/.test(d)) return null; // DDD
  const numero = d.slice(2);
  if (numero.length === 9 && numero.startsWith("9")) return `55${d}`;
  if (numero.length === 8 && /^[6-9]/.test(numero)) return `55${d}`; // celular antigo; fixo (2 a 5) não tem WhatsApp
  return null;
}

/** Link `https://wa.me/<número>?text=<texto>`; null quando o telefone não serve. */
export function linkWhatsappPara(telefone: string | null | undefined, texto: string): string | null {
  const numero = numeroWhatsapp(telefone);
  return numero ? `https://wa.me/${numero}?text=${encodeURIComponent(texto)}` : null;
}

const ASSINATURA = "Aqui é a Secretaria de Esporte e Lazer de Saquarema.";

function abertura(nome: string): string {
  const primeiro = nome.trim().split(/\s+/)[0];
  return primeiro ? `Olá, ${primeiro}!` : "Olá!";
}

/** Quem estava na fila e foi chamado: tem até o prazo para confirmar a vaga. */
export function mensagemConvocacao({ nome, prova, ate }: { nome: string; prova: string; ate: string }): string {
  return `${abertura(nome)} ${ASSINATURA} Abriu uma vaga para você em ${prova}. Entre em Minha conta no portal e confirme a vaga até ${ate}; depois disso ela passa para o próximo da fila.`;
}

/** Documentos que faltam ou foram recusados, um por linha. */
export function mensagemDocumentos({
  nome,
  protocolo,
  pendencias,
}: {
  nome: string;
  protocolo: string;
  pendencias: { tipo: string; motivo?: string }[];
}): string {
  const inicio = `${abertura(nome)} ${ASSINATURA} Sobre a inscrição ${protocolo}`;
  if (pendencias.length === 0) return `${inicio}: precisamos falar com você. Pode responder por aqui?`;
  const linhas = pendencias.map((p) => `- ${p.tipo}${p.motivo ? ` (${p.motivo})` : ""}`).join("\n");
  return `${inicio}, falta enviar ou corrigir:\n${linhas}\nEnvie em Minha conta no portal. Qualquer dúvida, é só responder por aqui.`;
}
