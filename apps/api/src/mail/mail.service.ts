import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { appendFile } from 'node:fs/promises';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { ESPERAS_MINUTOS } from './fila-email.constants';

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

/** Aviso curto ao cidadão. `caminho` é uma rota do site (ex.: `/minha-conta/inscricoes/<id>`). */
export interface Aviso {
  para: string;
  nome: string;
  assunto: string;
  paragrafos: string[];
  caminho?: string;
  rotuloLink?: string;
}

/** Domínio dos endereços técnicos das contas criadas no balcão sem e-mail (nada é enviado para eles). */
export const DOMINIO_SEM_EMAIL = 'sem-email.invalid';

export interface MensagemEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async enviarRecuperacaoSenha(
    email: string,
    nomeCompleto: string,
    rawToken: string,
  ): Promise<void> {
    const resetLink = `${this.baseFrontend()}/redefinir-senha?token=${encodeURIComponent(rawToken)}`;
    const nomeSeguro = escaparHtml(nomeCompleto);

    await this.enviar(
      {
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
      },
      'SMTP_HOST não configurado — envio de e-mail de recuperação ignorado em ambiente local.',
    );
  }

  async enviarConfirmacaoEmail(
    email: string,
    nomeCompleto: string,
    rawToken: string,
  ): Promise<void> {
    const link = `${this.baseFrontend()}/confirmar-email?token=${encodeURIComponent(rawToken)}`;
    const nomeSeguro = escaparHtml(nomeCompleto);

    await this.enviar(
      {
        to: email,
        subject: 'Confirme seu e-mail — Esporte e Lazer Saquarema',
        text: [
          `Olá, ${nomeCompleto}!`,
          '',
          'Sua conta no portal da Secretaria de Esporte e Lazer de Saquarema foi criada.',
          `Para ativá-la, abra o link abaixo nas próximas 24 horas:\n${link}`,
          '',
          'Se você não criou esta conta, ignore este e-mail.',
        ].join('\n'),
        html: [
          `<p>Olá, <strong>${nomeSeguro}</strong>!</p>`,
          '<p>Sua conta no portal da Secretaria de Esporte e Lazer de Saquarema foi criada.</p>',
          `<p><a href="${link}">Clique aqui para confirmar seu e-mail</a> (o link vale por <strong>24 horas</strong>).</p>`,
          '<p>Se você não criou esta conta, apenas ignore este e-mail.</p>',
        ].join('\n'),
      },
      'SMTP_HOST não configurado — envio de e-mail de confirmação ignorado em ambiente local.',
    );
  }

  /**
   * Aviso curto da inscrição (convite aceito, autorização, vaga, prazo...). Nunca derruba a operação: se o SMTP falhar,
   * o aviso vai para a fila de e-mails e é tentado de novo (`FilaEmailService`).
   */
  async avisar(aviso: Aviso): Promise<void> {
    const mensagem = this.montarAviso(aviso);
    try {
      await this.enviar(mensagem, `SMTP_HOST não configurado — aviso "${aviso.assunto}" não enviado.`);
    } catch (erro) {
      const motivo = (erro as Error).message;
      this.logger.error(`Falha ao enviar o aviso "${aviso.assunto}": ${motivo}. Vai para a fila de nova tentativa.`);
      try {
        await this.prisma.emailPendente.create({
          data: {
            para: mensagem.to,
            assunto: mensagem.subject,
            texto: mensagem.text,
            html: mensagem.html,
            tentativas: 1,
            ultimoErro: motivo.slice(0, 500),
            proximaTentativaEm: new Date(Date.now() + ESPERAS_MINUTOS[0] * 60_000),
          },
        });
      } catch (erroFila) {
        this.logger.error(`Não deu para pôr o aviso "${aviso.assunto}" na fila: ${(erroFila as Error).message}`);
      }
    }
  }

  /** Monta o e-mail de um aviso (texto e HTML escapado), sem enviar. Usado também pelos avisos em massa. */
  montarAviso(aviso: Aviso): MensagemEmail {
    const link = aviso.caminho ? `${this.baseFrontend()}${aviso.caminho}` : null;
    const rotulo = aviso.rotuloLink ?? 'Abrir no site';
    return {
      to: aviso.para,
      subject: `${aviso.assunto} — Esporte e Lazer Saquarema`,
      text: [`Olá, ${aviso.nome}!`, '', ...aviso.paragrafos, ...(link ? ['', `${rotulo}: ${link}`] : [])].join('\n'),
      html: [
        `<p>Olá, <strong>${escaparHtml(aviso.nome)}</strong>!</p>`,
        ...aviso.paragrafos.map((p) => `<p>${escaparHtml(p)}</p>`),
        ...(link ? [`<p><a href="${link}">${escaparHtml(rotulo)}</a></p>`] : []),
      ].join('\n'),
    };
  }

  /**
   * Código da segunda etapa do login do painel. Vai na hora, sem a fila: a fila só tentaria de novo depois de 5 min e o
   * código vence em 10. Sem como enviar, falha (a pessoa vê que o código não saiu). Só em desenvolvimento, sem SMTP e
   * sem arquivo de captura, o código vai para o log, para dar para entrar no painel local.
   */
  async enviarCodigoPainel(para: string, nome: string, codigo: string): Promise<void> {
    const texto = `Seu código para entrar no painel: ${codigo}. Vale por 10 minutos. Se não foi você, troque sua senha.`;
    const mensagem: MensagemEmail = {
      to: para,
      subject: 'Seu código para entrar no painel',
      text: `Olá, ${nome}!\n\n${texto}`,
      html: `<p>Olá, <strong>${escaparHtml(nome)}</strong>!</p><p>${escaparHtml(texto)}</p>`,
    };
    const temCaptura = Boolean((this.configService.get<string>('MAIL_CAPTURA_ARQUIVO') || '').trim());
    const temSmtp = Boolean((this.configService.get<string>('SMTP_HOST') || '').trim());
    if (!temCaptura && !temSmtp) {
      if (this.configService.get<string>('NODE_ENV') === 'development') {
        this.logger.warn(`SMTP_HOST não configurado (desenvolvimento). Código do painel para ${para}: ${codigo}`);
        return;
      }
      throw new Error('SMTP_HOST não configurado');
    }
    await this.enviar(mensagem, '');
  }

  /**
   * Envia uma mensagem pronta (fila de e-mails). Diferente dos avisos, falha de verdade quando não há como enviar
   * (sem SMTP e sem arquivo de captura), para a fila contar a tentativa.
   */
  async enviarMensagem(mensagem: MensagemEmail): Promise<void> {
    if (/\.invalid$/i.test(mensagem.to.trim())) return;
    const temCaptura = Boolean((this.configService.get<string>('MAIL_CAPTURA_ARQUIVO') || '').trim());
    const temSmtp = Boolean((this.configService.get<string>('SMTP_HOST') || '').trim());
    if (!temCaptura && !temSmtp) throw new Error('SMTP_HOST não configurado');
    await this.enviar(mensagem, '');
  }

  private baseFrontend(): string {
    return resolverBaseFrontendSegura(
      this.configService.get<string>('FRONTEND_URL'),
    );
  }

  private async enviar(
    mensagem: MensagemEmail,
    avisoSemSmtp: string,
  ): Promise<void> {
    // Conta criada no balcão sem e-mail: endereço técnico que não existe (RFC 2606). Não há para quem mandar.
    if (/\.invalid$/i.test(mensagem.to.trim())) return;
    // Testes de tela: grava a mensagem num arquivo (uma por linha) em vez de enviar.
    const captura = (
      this.configService.get<string>('MAIL_CAPTURA_ARQUIVO') || ''
    ).trim();
    if (captura) {
      await appendFile(captura, JSON.stringify(mensagem) + '\n');
      return;
    }

    const smtpHost = (this.configService.get<string>('SMTP_HOST') || '').trim();

    if (!smtpHost) {
      // Não logar token, link com token ou credenciais quando SMTP estiver ausente
      this.logger.warn(avisoSemSmtp);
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

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth:
        smtpUser && smtpPass
          ? { user: smtpUser, pass: smtpPass }
          : undefined,
    });

    await transporter.sendMail({ from: smtpFrom, ...mensagem });
  }
}
