import { PrivacidadeController } from './privacidade.controller';

describe('PrivacidadeController', () => {
  const original = process.env.DOCUMENTOS_RETENCAO_DIAS;
  afterEach(() => {
    if (original === undefined) delete process.env.DOCUMENTOS_RETENCAO_DIAS;
    else process.env.DOCUMENTOS_RETENCAO_DIAS = original;
  });

  it('usa 90 dias quando DOCUMENTOS_RETENCAO_DIAS não está definido', () => {
    delete process.env.DOCUMENTOS_RETENCAO_DIAS;
    expect(new PrivacidadeController().obter()).toEqual({ diasRetencaoDocumentos: 90 });
  });

  it('devolve o mesmo prazo que a rotina aplica, inclusive o mínimo de 30 dias', () => {
    process.env.DOCUMENTOS_RETENCAO_DIAS = '120';
    expect(new PrivacidadeController().obter().diasRetencaoDocumentos).toBe(120);
    process.env.DOCUMENTOS_RETENCAO_DIAS = '10';
    expect(new PrivacidadeController().obter().diasRetencaoDocumentos).toBe(30);
  });
});
