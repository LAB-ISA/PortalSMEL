import { AlertaErroService, type ErroInterno } from './alerta-erro.service';

const AGORA = new Date('2027-06-01T15:00:00Z');
const MIN = 60 * 1000;

const erro = (over: Partial<ErroInterno> = {}): ErroInterno => ({
  metodo: 'POST',
  rota: '/api/inscricoes',
  status: 500,
  mensagem: 'connect ECONNREFUSED 127.0.0.1:3306',
  stack: 'Error: connect ECONNREFUSED\n    at a (x.js:1)\n    at b (y.js:2)',
  ...over,
});

describe('AlertaErroService', () => {
  let mail: { enviarMensagem: jest.Mock };
  let config: { get: jest.Mock };
  let service: AlertaErroService;

  beforeEach(() => {
    mail = { enviarMensagem: jest.fn().mockResolvedValue(undefined) };
    config = { get: jest.fn((k: string) => (k === 'ALERTA_EMAIL' ? 'ti@saquarema.rj.gov.br, esporte@saquarema.rj.gov.br' : undefined)) };
    service = new AlertaErroService(mail as never, config as never);
  });

  it('sem ALERTA_EMAIL não manda nada (e não quebra)', async () => {
    config.get.mockReturnValue(undefined);
    await expect(service.registrar(erro(), AGORA)).resolves.toBeUndefined();
    expect(mail.enviarMensagem).not.toHaveBeenCalled();
  });

  it('manda um e-mail para todos os endereços, com a rota, o erro e o começo da pilha, sem dados da pessoa', async () => {
    await service.registrar(erro(), AGORA);

    expect(mail.enviarMensagem).toHaveBeenCalledTimes(1);
    const m = mail.enviarMensagem.mock.calls[0][0];
    expect(m.to).toBe('ti@saquarema.rj.gov.br, esporte@saquarema.rj.gov.br');
    expect(m.subject).toBe('[Portal Esporte e Lazer] Erro 500 em POST /api/inscricoes');
    expect(m.text).toContain('POST /api/inscricoes');
    expect(m.text).toContain('connect ECONNREFUSED');
    expect(m.text).toContain('at a (x.js:1)');
    expect(m.text).toContain('01/06/2027 12:00'); // horário de Brasília
    expect(m.html).toContain('<pre');
  });

  it('o mesmo erro só avisa de novo depois de 1 hora, contando as vezes que repetiu', async () => {
    await service.registrar(erro(), AGORA);
    await service.registrar(erro(), new Date(AGORA.getTime() + 10 * MIN));
    await service.registrar(erro(), new Date(AGORA.getTime() + 30 * MIN));
    expect(mail.enviarMensagem).toHaveBeenCalledTimes(1);

    await service.registrar(erro(), new Date(AGORA.getTime() + 61 * MIN));
    expect(mail.enviarMensagem).toHaveBeenCalledTimes(2);
    expect(mail.enviarMensagem.mock.calls[1][0].text).toContain('Repetiu 2 vezes desde o último aviso');
  });

  it('erros diferentes (rota ou motivo) avisam cada um; número no texto não conta como motivo novo', async () => {
    await service.registrar(erro(), AGORA);
    await service.registrar(erro({ rota: '/api/matriculas' }), AGORA);
    await service.registrar(erro({ mensagem: 'Table users does not exist' }), AGORA);
    await service.registrar(erro({ mensagem: 'connect ECONNREFUSED 127.0.0.1:3307' }), AGORA);
    expect(mail.enviarMensagem).toHaveBeenCalledTimes(3);
  });

  it('no máximo 10 e-mails por hora, mesmo com muitos erros diferentes', async () => {
    for (let i = 0; i < 15; i += 1) await service.registrar(erro({ rota: `/api/rota-${'x'.repeat(i + 1)}` }), AGORA);
    expect(mail.enviarMensagem).toHaveBeenCalledTimes(10);

    await service.registrar(erro({ rota: '/api/outra-rota' }), new Date(AGORA.getTime() + 61 * MIN));
    expect(mail.enviarMensagem).toHaveBeenCalledTimes(11);
  });

  it('se o e-mail falhar, só registra no log: o erro original não se perde nem derruba nada', async () => {
    mail.enviarMensagem.mockRejectedValueOnce(new Error('SMTP fora'));
    await expect(service.registrar(erro(), AGORA)).resolves.toBeUndefined();
  });
});
