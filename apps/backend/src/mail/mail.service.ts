import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolverBaseFrontendSegura(valorBruto?: string): string {
  const primeiraOrigem = (valorBruto || '')
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .find((item) => /^https?:\/\//i.test(item));

  return primeiraOrigem || 'http://localhost:3000';
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly configService: ConfigService) {}

  async enviarRecuperacaoSenha(
    email: string,
    nomeCompleto: string,
    rawToken: string,
  ): Promise<void> {
    const smtpHost = (this.configService.get<string>('SMTP_HOST') || '').trim();

    if (!smtpHost) {
      // Não logar token, link com token ou credenciais quando SMTP estiver ausente
      this.logger.warn(
        'SMTP_HOST não configurado — envio de e-mail de recuperação ignorado em ambiente local.',
      );
      return;
    }

    const smtpPort = Number(this.configService.get<string>('SMTP_PORT')) || 587;
    const smtpSecure =
      (this.configService.get<string>('SMTP_SECURE') || '').trim() === 'true';
    const smtpUser = (this.configService.get<string>('SMTP_USER') || '').trim();
    const smtpPass = this.configService.get<string>('SMTP_PASS') || '';
    const smtpFrom =
      (this.configService.get<string>('SMTP_FROM') || '').trim() ||
      'Festival de Verão Saquarema <no-reply@saquarema.rj.gov.br>';

    const frontendUrl = resolverBaseFrontendSegura(
      this.configService.get<string>('FRONTEND_URL'),
    );

    const resetLink = `${frontendUrl}/redefinir-senha?token=${encodeURIComponent(rawToken)}`;
    const nomeSeguro = escaparHtml(nomeCompleto);

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth:
        smtpUser && smtpPass
          ? { user: smtpUser, pass: smtpPass }
          : undefined,
    });

    await transporter.sendMail({
      from: smtpFrom,
      to: email,
      subject: 'Recuperação de senha — Festival de Verão de Saquarema',
      text: [
        `Olá, ${nomeCompleto}!`,
        '',
        'Recebemos uma solicitação para redefinir a senha da sua conta de representante no Festival de Verão de Saquarema.',
        `Acesse o link abaixo nos próximos 30 minutos para criar uma nova senha:\n${resetLink}`,
        '',
        'Se você não solicitou esta alteração, ignore este e-mail.',
      ].join('\n'),
      html: [
        `<p>Olá, <strong>${nomeSeguro}</strong>!</p>`,
        '<p>Recebemos uma solicitação para redefinir a senha da sua conta de representante no Festival de Verão de Saquarema.</p>',
        `<p><a href="${resetLink}">Clique aqui para redefinir sua senha</a> (o link é válido por <strong>30 minutos</strong>).</p>`,
        '<p>Se você não solicitou esta alteração, apenas ignore este e-mail.</p>',
      ].join('\n'),
    });
  }
}
