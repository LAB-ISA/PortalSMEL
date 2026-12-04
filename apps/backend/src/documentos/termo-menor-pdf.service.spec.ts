import { TermoMenorPdfService } from './termo-menor-pdf.service';

describe('TermoMenorPdfService', () => {
  const service = new TermoMenorPdfService();

  it('gera um buffer PDF válido em memória para o Termo de Autorização de Menor', async () => {
    const buffer = await service.gerarModeloEmBranco();

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(1000);
    expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });
});
