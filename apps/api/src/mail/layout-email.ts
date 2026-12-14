/**
 * Layout dos e-mails do portal da Secretaria de Esporte e Lazer de Saquarema: faixa azul-marinho com a marca, as cores
 * da Prefeitura numa linha fina, cartão branco com o texto e um botão, e o rodapé com o endereço.
 *
 * Feito para os leitores de e-mail (Gmail, Outlook, celular): tabelas, estilos inline e fontes do sistema. A marca vem
 * do próprio site (`/marca/email-secretaria-branca.png`, 440 px; no rodapé, `/marca/email-labisa.png`, 280 px); se a imagem não carregar, o texto alternativo diz o nome.
 * Tudo que vem de fora é escapado aqui.
 */

const COR = {
  marinho: '#0f2f57',
  azul: '#2f6fb3',
  verde: '#2eaa5c',
  amarelo: '#ffd500',
  nevoa: '#eef3f8',
  tinta: '#231f20',
  tinta2: '#4a4a4a',
  linha: '#e6e1da',
};
const FONTE = "font-family:Arial,Helvetica,sans-serif;";
const ENDERECO = 'Rua Coronel Madureira, 77, Centro - Saquarema, RJ';

export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Texto curto do link: sem o https://, sem a consulta e com no máximo 40 caracteres ("www.google.com/maps/search/…"). */
function rotuloDoLink(url: string): string {
  const semProtocolo = url.replace(/^https?:\/\//, '');
  const caminho = semProtocolo.split(/[?#]/)[0];
  const curto = caminho.length > 40 ? caminho.slice(0, 40) : caminho;
  return curto === semProtocolo ? curto : `${curto}…`;
}

/** Escapa o parágrafo e transforma os endereços (https://...) em link, deixando de fora a pontuação do fim. */
function paragrafoComLinks(texto: string): string {
  return escaparHtml(texto).replace(/https?:\/\/[^\s<>"']+/g, (achado) => {
    const url = achado.replace(/[.,;:!?)]+$/, '');
    const resto = achado.slice(url.length);
    return `<a href="${url}" target="_blank" style="color:${COR.azul};word-break:break-all;">${rotuloDoLink(url)}</a>${resto}`;
  });
}

export interface ConteudoEmail {
  /** Origem do site (FRONTEND_URL), para a marca e o link do rodapé. */
  base: string;
  /** Texto que aparece ao lado do assunto na caixa de entrada. */
  previa: string;
  /** Título grande no topo do cartão (em geral, o assunto sem o nome do portal). */
  titulo?: string;
  nome: string;
  paragrafos: string[];
  botao?: { rotulo: string; url: string };
  /** Código em destaque (login do painel). */
  codigo?: string;
  /** Linha menor depois do botão (ex.: "Se não foi você, ignore"). */
  nota?: string;
  /** E-mail da Secretaria para dúvidas (SMTP_REPLY_TO). Sem ele, o rodapé diz que não precisa responder. */
  contato?: string;
}

export function layoutEmail(c: ConteudoEmail): string {
  const base = escaparHtml(c.base);
  const paragrafos = c.paragrafos
    .map((p) => `<p style="margin:0 0 16px;${FONTE}font-size:16px;line-height:24px;color:${COR.tinta};">${paragrafoComLinks(p)}</p>`)
    .join('');
  const codigo = c.codigo
    ? `<p style="margin:8px 0 24px;text-align:center;"><span style="display:inline-block;padding:14px 24px;border-radius:8px;background:${COR.nevoa};${FONTE}font-size:32px;font-weight:bold;letter-spacing:8px;color:${COR.marinho};">${escaparHtml(c.codigo)}</span></p>`
    : '';
  const url = c.botao ? escaparHtml(c.botao.url) : '';
  const botao = c.botao
    ? `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:8px auto 24px;"><tr><td style="border-radius:8px;background:${COR.azul};">` +
      `<a href="${url}" target="_blank" style="display:inline-block;padding:14px 28px;${FONTE}font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:8px;">${escaparHtml(c.botao.rotulo)}</a>` +
      `</td></tr></table>` +
      `<p style="margin:0 0 16px;${FONTE}font-size:13px;line-height:20px;color:${COR.tinta2};">Se o botão não funcionar, copie este endereço no navegador:<br><a href="${url}" style="color:${COR.azul};word-break:break-all;">${url}</a></p>`
    : '';
  const titulo = c.titulo
    ? `<h1 style="margin:0 0 20px;${FONTE}font-size:24px;line-height:30px;font-weight:bold;color:${COR.marinho};">${escaparHtml(c.titulo)}</h1>`
    : '';
  const nota = c.nota
    ? `<p style="margin:16px 0 0;padding-top:16px;border-top:1px solid ${COR.linha};${FONTE}font-size:13px;line-height:20px;color:${COR.tinta2};">${escaparHtml(c.nota)}</p>`
    : '';
  const contato = c.contato ? escaparHtml(c.contato) : '';
  const rodapeContato = contato
    ? `Dúvidas? Responda este e-mail ou escreva para <a href="mailto:${contato}" style="color:${COR.azul};">${contato}</a>.`
    : 'Este é um e-mail automático; não precisa responder.';
  // Uma faixa por cor da Prefeitura, como no site.
  const faixa = [COR.azul, COR.verde, COR.amarelo]
    .map((cor) => `<td style="height:6px;line-height:6px;font-size:0;background:${cor};">&nbsp;</td>`)
    .join('');

  return [
    '<!DOCTYPE html>',
    '<html lang="pt-BR">',
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">',
    '<title>Esporte e Lazer Saquarema</title></head>',
    `<body style="margin:0;padding:0;background:${COR.nevoa};">`,
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escaparHtml(c.previa)}</div>`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COR.nevoa};"><tr><td align="center" style="padding:24px 12px;">`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">`,
    // Topo com a marca
    `<tr><td style="background:${COR.marinho};padding:24px 32px;border-radius:12px 12px 0 0;">`,
    `<a href="${base}" target="_blank"><img src="${base}/marca/email-secretaria-branca.png" width="220" height="55" alt="Secretaria Municipal de Esporte e Lazer de Saquarema" style="display:block;border:0;width:220px;height:auto;${FONTE}font-size:16px;font-weight:bold;color:#ffffff;"></a>`,
    `</td></tr>`,
    `<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${faixa}</tr></table></td></tr>`,
    // Conteúdo
    `<tr><td style="background:#ffffff;padding:32px;">`,
    titulo,
    `<p style="margin:0 0 16px;${FONTE}font-size:18px;line-height:26px;color:${COR.marinho};">Olá, <strong>${escaparHtml(c.nome)}</strong>!</p>`,
    paragrafos,
    codigo,
    botao,
    nota,
    `</td></tr>`,
    // Rodapé
    `<tr><td style="background:#ffffff;border-top:1px solid ${COR.linha};padding:20px 32px;border-radius:0 0 12px 12px;">`,
    `<p style="margin:0 0 4px;${FONTE}font-size:13px;line-height:20px;font-weight:bold;color:${COR.marinho};">Secretaria Municipal de Esporte e Lazer · Prefeitura de Saquarema</p>`,
    `<p style="margin:0 0 4px;${FONTE}font-size:12px;line-height:18px;color:${COR.tinta2};">${ENDERECO}</p>`,
    `<p style="margin:0;${FONTE}font-size:12px;line-height:18px;color:${COR.tinta2};"><a href="${base}" target="_blank" style="color:${COR.azul};">Portal de Esporte e Lazer</a> · ${rodapeContato}</p>`,
    `<p style="margin:16px 0 0;text-align:center;${FONTE}font-size:11px;line-height:16px;color:${COR.tinta2};">Desenvolvido por<br>` +
      `<img src="${base}/marca/email-labisa.png" width="140" height="40" alt="LAB-ISA - Laboratório de Inovação e Sustentabilidade Aplicada" style="display:inline-block;margin-top:6px;border:0;width:140px;height:auto;${FONTE}font-size:12px;color:${COR.marinho};"></p>`,
    `</td></tr>`,
    '</table>',
    '</td></tr></table>',
    '</body></html>',
  ].join('\n');
}
