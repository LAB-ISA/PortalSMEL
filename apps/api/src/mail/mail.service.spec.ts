import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync, unlinkSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { Test, TestingModule } from '@nestjs/testing';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from './mail.service';

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(),
}));

describe('MailService', () => {
  let service: MailService;
  const mockedCreateTransport = nodemailer.createTransport as jest.Mock;
  const mockSendMail = jest.fn();
  const mockPrisma = { emailPendente: { create: jest.fn() } };

  function buildConfigService(values: Record<string, string | undefined>) {
    return {
      get: jest.fn((key: string) => values[key]),
    };
  }

  async function createService(values: Record<string, string | undefined>) {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MailService,
        {
          provide: ConfigService,
          useValue: buildConfigService(values),
        },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    return module.get<MailService>(MailService);
  }

  beforeEach(() => {
    jest.clearAllMocks();
    mockSendMail.mockResolvedValue({ messageId: 'msg-1' });
    mockedCreateTransport.mockReturnValue({ sendMail: mockSendMail });
  });

  it('deve ignorar envio sem lançar erro e sem logar o token quando SMTP_HOST não estiver configurado', async () => {
    service = await createService({ SMTP_HOST: '' });

    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const logSpy = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);

    const rawToken = 'segredo-super-sensivel-token-123456';

    await expect(
      service.enviarRecuperacaoSenha('atleta@saquarema.rj.gov.br', 'João', rawToken),
    ).resolves.toBeUndefined();

    expect(mockedCreateTransport).not.toHaveBeenCalled();
    expect(mockSendMail).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).not.toContain(rawToken);
    expect(logSpy).not.toHaveBeenCalled();

    warnSpy.mockRestore();
    logSpy.mockRestore();
  });

  it('deve enviar e-mail com link de redefinição e escapar HTML do nome quando SMTP_HOST estiver configurado', async () => {
    service = await createService({
      SMTP_HOST: 'smtp.saquarema.rj.gov.br',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
      SMTP_USER: 'mailer@saquarema.rj.gov.br',
      SMTP_PASS: 'app-pass',
      SMTP_FROM: 'Festival <no-reply@saquarema.rj.gov.br>',
      FRONTEND_URL:
        'https://festival.saquarema.rj.gov.br/, https://www.festival.saquarema.rj.gov.br',
    });

    await service.enviarRecuperacaoSenha(
      'atleta@saquarema.rj.gov.br',
      'Maria <script>alert(1)</script>',
      'token_abc+123',
    );

    expect(mockedCreateTransport).toHaveBeenCalledWith({
      host: 'smtp.saquarema.rj.gov.br',
      port: 587,
      secure: false,
      auth: {
        user: 'mailer@saquarema.rj.gov.br',
        pass: 'app-pass',
      },
    });

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const payload = mockSendMail.mock.calls[0][0];
    expect(payload.to).toBe('atleta@saquarema.rj.gov.br');
    expect(payload.from).toBe('Festival <no-reply@saquarema.rj.gov.br>');
    expect(payload.html).toContain(
      'https://festival.saquarema.rj.gov.br/redefinir-senha?token=token_abc%2B123',
    );
    expect(payload.html).toContain('Maria &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(payload.html).not.toContain('<script>');
  });

  it('enviarConfirmacaoEmail monta o link com encodeURIComponent e escapa o nome', async () => {
    service = await createService({
      SMTP_HOST: 'smtp.saquarema.rj.gov.br',
      FRONTEND_URL: 'https://esporte.saquarema.rj.gov.br',
    });

    await service.enviarConfirmacaoEmail(
      'atleta@saquarema.rj.gov.br',
      'Ana <b>',
      'tok+en/1',
    );

    const payload = mockSendMail.mock.calls[0][0];
    expect(payload.subject).toBe(
      'Confirme seu e-mail — Esporte e Lazer Saquarema',
    );
    expect(payload.text).toContain(
      'https://esporte.saquarema.rj.gov.br/confirmar-email?token=tok%2Ben%2F1',
    );
    expect(payload.text).toContain('24 horas');
    expect(payload.html).toContain('Ana &lt;b&gt;');
  });

  it('enviarConfirmacaoEmail ignora o envio sem SMTP_HOST e não loga o token', async () => {
    service = await createService({ SMTP_HOST: '' });
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    await expect(
      service.enviarConfirmacaoEmail('a@b.com', 'Ana', 'token-secreto-123'),
    ).resolves.toBeUndefined();

    expect(mockSendMail).not.toHaveBeenCalled();
    expect(warnSpy.mock.calls[0][0]).not.toContain('token-secreto-123');
    warnSpy.mockRestore();
  });

  describe('SMTP_REPLY_TO (e-mail da Secretaria para as respostas)', () => {
    it('quem responde o e-mail escreve para a Secretaria, e o rodapé mostra o endereço', async () => {
      service = await createService({
        SMTP_HOST: 'smtp.exemplo.com',
        SMTP_FROM: 'Portal <no-reply@saquarema.rj.gov.br>',
        SMTP_REPLY_TO: ' sm.esportelazer@saquarema.rj.gov.br ',
        FRONTEND_URL: 'https://esporte.saquarema.rj.gov.br',
      });
      await service.avisar({ para: 'a@b.com', nome: 'Ana', assunto: 'Vaga liberada', paragrafos: ['Abriu.'] });
      const msg = mockSendMail.mock.calls[0][0];
      expect(msg.from).toBe('Portal <no-reply@saquarema.rj.gov.br>');
      expect(msg.replyTo).toBe('sm.esportelazer@saquarema.rj.gov.br');
      expect(msg.html).toContain('href="mailto:sm.esportelazer@saquarema.rj.gov.br"');
      expect(msg.html).not.toContain('não precisa responder');
    });

    it('sem SMTP_REPLY_TO (ou com valor que não é e-mail) não manda Reply-To e o rodapé segue igual', async () => {
      for (const valor of [undefined, 'não é e-mail']) {
        mockSendMail.mockClear();
        service = await createService({ SMTP_HOST: 'smtp.exemplo.com', SMTP_REPLY_TO: valor });
        await service.avisar({ para: 'a@b.com', nome: 'Ana', assunto: 'Vaga liberada', paragrafos: ['Abriu.'] });
        const msg = mockSendMail.mock.calls[0][0];
        expect(msg).not.toHaveProperty('replyTo');
        expect(msg.html).toContain('não precisa responder');
      }
    });
  });

  describe('avisar (avisos da inscrição)', () => {
    it('falha do SMTP não derruba quem chamou', async () => {
      service = await createService({ SMTP_HOST: 'smtp.exemplo.com' });
      mockSendMail.mockRejectedValueOnce(new Error('conexão recusada'));
      const erro = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      await expect(
        service.avisar({ para: 'a@b.com', nome: 'Ana', assunto: 'Teste', paragrafos: ['Oi'] }),
      ).resolves.toBeUndefined();
      expect(erro).toHaveBeenCalledWith(expect.stringContaining('conexão recusada'));
    });

    it('falha do SMTP põe o aviso na fila para tentar de novo em 5 minutos', async () => {
      service = await createService({ SMTP_HOST: 'smtp.exemplo.com' });
      mockSendMail.mockRejectedValueOnce(new Error('timeout'));
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      const antes = Date.now();
      await service.avisar({ para: 'a@b.com', nome: 'Ana', assunto: 'Teste', paragrafos: ['Oi'] });
      const { data } = mockPrisma.emailPendente.create.mock.calls[0][0];
      expect(data).toMatchObject({ para: 'a@b.com', assunto: 'Teste — Esporte e Lazer Saquarema', tentativas: 1, ultimoErro: 'timeout' });
      expect(data.texto).toContain('Olá, Ana!');
      expect(data.proximaTentativaEm.getTime()).toBeGreaterThanOrEqual(antes + 5 * 60_000);
    });

    it('endereço técnico .invalid (conta do balcão sem e-mail): não envia nem põe na fila', async () => {
      service = await createService({ SMTP_HOST: 'smtp.exemplo.com' });
      await service.avisar({ para: '12345678909@sem-email.invalid', nome: 'Ana', assunto: 'Teste', paragrafos: ['Oi'] });
      expect(mockSendMail).not.toHaveBeenCalled();
      expect(mockPrisma.emailPendente.create).not.toHaveBeenCalled();
      await expect(service.enviarMensagem({ to: 'x@sem-email.invalid', subject: 's', text: 't', html: 'h' })).resolves.toBeUndefined();
      expect(mockSendMail).not.toHaveBeenCalled();
    });

    it('se nem a fila aceitar, só registra no log', async () => {
      service = await createService({ SMTP_HOST: 'smtp.exemplo.com' });
      mockSendMail.mockRejectedValueOnce(new Error('timeout'));
      mockPrisma.emailPendente.create.mockRejectedValueOnce(new Error('banco fora'));
      const erro = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      await expect(service.avisar({ para: 'a@b.com', nome: 'Ana', assunto: 'Teste', paragrafos: ['Oi'] })).resolves.toBeUndefined();
      expect(erro).toHaveBeenCalledWith(expect.stringContaining('banco fora'));
    });

    it('monta o link do site e escapa o HTML', async () => {
      service = await createService({ SMTP_HOST: 'smtp.exemplo.com', FRONTEND_URL: 'https://esporte.saquarema.rj.gov.br' });
      await service.avisar({
        para: 'a@b.com',
        nome: '<Ana>',
        assunto: 'Vaga liberada',
        paragrafos: ['Abriu <vaga>.'],
        caminho: '/minha-conta/inscricoes/abc',
        rotuloLink: 'Confirmar vaga',
      });
      const msg = mockSendMail.mock.calls[0][0];
      expect(msg.subject).toBe('Vaga liberada — Esporte e Lazer Saquarema');
      expect(msg.text).toContain('Confirmar vaga: https://esporte.saquarema.rj.gov.br/minha-conta/inscricoes/abc');
      expect(msg.html).toContain('&lt;Ana&gt;');
      expect(msg.html).toContain('Abriu &lt;vaga&gt;.');
    });

    it('com MAIL_CAPTURA_ARQUIVO grava a mensagem no arquivo em vez de enviar', async () => {
      const arquivo = join(tmpdir(), `captura-${Date.now()}.jsonl`);
      service = await createService({ SMTP_HOST: 'smtp.exemplo.com', MAIL_CAPTURA_ARQUIVO: arquivo });
      await service.avisar({ para: 'a@b.com', nome: 'Ana', assunto: 'Teste', paragrafos: ['Oi'], caminho: '/x' });
      expect(mockSendMail).not.toHaveBeenCalled();
      const linha = JSON.parse(readFileSync(arquivo, 'utf8').trim());
      expect(linha.to).toBe('a@b.com');
      unlinkSync(arquivo);
    });
  });

  describe('enviarCodigoPainel (segunda etapa do login do painel)', () => {
    it('com MAIL_CAPTURA_ARQUIVO grava o e-mail com o assunto e o código', async () => {
      const arquivo = join(tmpdir(), `codigo-painel-${Date.now()}.jsonl`);
      service = await createService({ MAIL_CAPTURA_ARQUIVO: arquivo });
      await service.enviarCodigoPainel('carla@saquarema.rj.gov.br', 'Carla', '048213');
      const linha = JSON.parse(readFileSync(arquivo, 'utf8').trim()) as { to: string; subject: string; text: string };
      unlinkSync(arquivo);
      expect(linha.to).toBe('carla@saquarema.rj.gov.br');
      expect(linha.subject).toBe('Seu código para entrar no painel');
      expect(linha.text).toContain(
        'Seu código para entrar no painel: 048213. Vale por 10 minutos. Se não foi você, troque sua senha.',
      );
    });

    it('com SMTP envia na hora (sem fila)', async () => {
      service = await createService({ SMTP_HOST: 'smtp.exemplo.gov.br' });
      await service.enviarCodigoPainel('carla@saquarema.rj.gov.br', 'Carla <b>', '111222');
      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'carla@saquarema.rj.gov.br', subject: 'Seu código para entrar no painel' }),
      );
      expect(mockSendMail.mock.calls[0][0].html).not.toContain('<b>');
      expect(mockPrisma.emailPendente.create).not.toHaveBeenCalled();
    });

    it('sem SMTP e sem captura, em produção, falha (para a pessoa saber que o código não saiu)', async () => {
      service = await createService({ NODE_ENV: 'production' });
      await expect(service.enviarCodigoPainel('carla@saquarema.rj.gov.br', 'Carla', '111222')).rejects.toThrow();
    });

    it('sem SMTP em desenvolvimento, mostra o código no log e não falha', async () => {
      service = await createService({ NODE_ENV: 'development' });
      const logSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      await expect(service.enviarCodigoPainel('carla@saquarema.rj.gov.br', 'Carla', '111222')).resolves.toBeUndefined();
      expect(logSpy.mock.calls.some(([m]) => String(m).includes('111222'))).toBe(true);
      logSpy.mockRestore();
    });
  });
});
