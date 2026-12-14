import { layoutEmail } from './layout-email';

const BASE = 'https://esporte.saquarema.rj.gov.br';

describe('layoutEmail (identidade do portal da Secretaria)', () => {
  const html = layoutEmail({
    base: BASE,
    previa: 'Confirme seu e-mail <já>',
    titulo: 'Confirme seu <e-mail>',
    nome: 'Ana <b>',
    paragrafos: ['Primeira & segunda.', 'Outra linha'],
    botao: { rotulo: 'Confirmar e-mail', url: `${BASE}/confirmar-email?token=a&b=1` },
    nota: 'Se não foi você, ignore.',
  });

  it('é um documento HTML completo, em português, com a marca da Secretaria e as cores do portal', () => {
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain(`src="${BASE}/marca/email-secretaria-branca.png"`);
    expect(html).toContain('alt="Secretaria Municipal de Esporte e Lazer de Saquarema"');
    expect(html).toContain('#0f2f57'); // marinho
    expect(html).toContain('#2f6fb3'); // azul
    expect(html).not.toMatch(/Festival/i);
  });

  it('escapa tudo o que vem de fora (nome, parágrafos, prévia, nota) e o link do botão', () => {
    expect(html).toContain('Olá, <strong>Ana &lt;b&gt;</strong>!');
    expect(html).toContain('Primeira &amp; segunda.');
    expect(html).toContain('Confirme seu e-mail &lt;já&gt;');
    expect(html).toMatch(/<h1 [^>]*>Confirme seu &lt;e-mail&gt;<\/h1>/);
    expect(html).toContain(`href="${BASE}/confirmar-email?token=a&amp;b=1"`);
    expect(html).toContain('>Confirmar e-mail<');
    expect(html).toContain('Se não foi você, ignore.');
    expect(html).not.toContain('<b>');
  });

  it('o botão também tem o link escrito, para quem não consegue clicar', () => {
    expect(html).toContain('Se o botão não funcionar, copie este endereço');
    expect(html).toMatch(/<table role="presentation" align="center"[^>]*margin:8px auto 24px;[^>]*><tr><td[^>]*><a href="https:\/\/esporte/);
    expect(html).toContain(`${BASE}/confirmar-email?token=a&amp;b=1</a>`);
  });

  it('endereço no meio do texto vira link clicável, sem levar o ponto final e sem abrir brecha para HTML', () => {
    const comLink = layoutEmail({
      base: BASE,
      previa: 'Lembrete',
      nome: 'Ana',
      paragrafos: ['Onde: Praia de Itaúna. Mapa: https://www.google.com/maps/search/?api=1&query=Ita%C3%BAna.', 'Veja "https://x.com/<script>"'],
    });
    expect(comLink).toContain(
      '<a href="https://www.google.com/maps/search/?api=1&amp;query=Ita%C3%BAna" target="_blank" style="color:#2f6fb3;word-break:break-all;">www.google.com/maps/search/…</a>.',
    );
    expect(comLink).not.toContain('<script>');
  });

  it('com contato, o rodapé convida a responder e mostra o e-mail da Secretaria (escapado)', () => {
    const comContato = layoutEmail({ base: BASE, previa: 'x', nome: 'Ana', paragrafos: [], contato: 'sm.esporte"lazer@saquarema.rj.gov.br' });
    expect(comContato).toContain('Dúvidas? Responda este e-mail ou escreva para');
    expect(comContato).toContain('href="mailto:sm.esporte&quot;lazer@saquarema.rj.gov.br"');
    expect(comContato).not.toContain('não precisa responder');
  });

  it('código em destaque (painel) e rodapé com o endereço da Secretaria e o link do portal', () => {
    const comCodigo = layoutEmail({ base: BASE, previa: 'Código', nome: 'Carla', paragrafos: [], codigo: '123456' });
    expect(comCodigo).toMatch(/letter-spacing:[^"]*">123456</);
    expect(comCodigo).toContain('Rua Coronel Madureira, 77, Centro - Saquarema, RJ');
    expect(comCodigo).toContain(`href="${BASE}"`);
    expect(comCodigo).not.toContain('Se o botão não funcionar');
    expect(comCodigo).not.toContain('<h1');
    expect(comCodigo).toContain(`src="${BASE}/marca/email-labisa.png"`);
    expect(comCodigo).toMatch(/<p style="margin:16px 0 0;text-align:center;[^"]*">Desenvolvido por<br><img [^>]*email-labisa/);
    expect(comCodigo).toContain('alt="LAB-ISA - Laboratório de Inovação e Sustentabilidade Aplicada"');
  });
});
