import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { appendFile } from 'node:fs/promises';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { ESPERAS_MINUTOS } from './fila-email.constants';

import { layoutEmail } from './layout-email';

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
    const paragrafos = [
      'Recebemos um pedido para redefinir a senha da sua conta no portal da Secretaria de Esporte e Lazer de Saquarema.',
      'Use o botão abaixo nos próximos 30 minutos para criar uma senha nova.',
    ];
    const nota = 'Se você não pediu a troca de senha, ignore este e-mail: a sua senha continua a mesma.';

    await this.enviar(
      {
        to: email,
        subject: 'Redefinir sua senha — Esporte e Lazer Saquarema',
        text: [`Olá, ${nomeCompleto}!`, '', ...paragrafos, resetLink, '', nota].join('\n'),
        html: layoutEmail({
          base: this.baseFrontend(),
          contato: this.contato(),
          previa: 'Crie uma senha nova nos próximos 30 minutos.',
          titulo: 'Redefinir sua senha',
          nome: nomeCompleto,
          paragrafos,
          botao: { rotulo: 'Criar uma senha nova', url: resetLink },
          nota,
        }),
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
    const paragrafos = [
      'Sua conta no portal da Secretaria de Esporte e Lazer de Saquarema foi criada.',
      'Para ativá-la, confirme seu e-mail nas próximas 24 horas. Depois é só entrar e se inscrever nos eventos, projetos e escolinhas.',
    ];
    const nota = 'Se você não criou esta conta, ignore este e-mail.';

    await this.enviar(
      {
        to: email,
        subject: 'Confirme seu e-mail — Esporte e Lazer Saquarema',
        text: [`Olá, ${nomeCompleto}!`, '', ...paragrafos, link, '', nota].join('\n'),
        html: layoutEmail({
          base: this.baseFrontend(),
          contato: this.contato(),
          previa: 'Falta só confirmar seu e-mail para ativar a conta.',
          titulo: 'Confirme seu e-mail',
          nome: nomeCompleto,
          paragrafos,
          botao: { rotulo: 'Confirmar meu e-mail', url: link },
          nota,
        }),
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
      html: layoutEmail({
        base: this.baseFrontend(),
        contato: this.contato(),
        previa: aviso.paragrafos[0] ?? aviso.assunto,
        titulo: aviso.assunto,
        nome: aviso.nome,
        paragrafos: aviso.paragrafos,
        ...(link ? { botao: { rotulo, url: link } } : {}),
      }),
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
      html: layoutEmail({
        base: this.baseFrontend(),
        contato: this.contato(),
        previa: `Código ${codigo}: vale por 10 minutos.`,
        titulo: 'Seu código para entrar no painel',
        nome,
        paragrafos: ['Use este código para entrar no painel da Secretaria de Esporte e Lazer. Ele vale por 10 minutos.'],
        codigo,
        nota: 'Se não foi você que tentou entrar, troque sua senha: alguém pode estar com ela.',
      }),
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

  /** E-mail da Secretaria que recebe as respostas (SMTP_REPLY_TO). Valor que não parece e-mail é ignorado. */
  private contato(): string | undefined {
    const valor = (this.configService.get<string>('SMTP_REPLY_TO') || '').trim();
    return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(valor) ? valor : undefined;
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
      'Esporte e Lazer Saquarema <no-reply@saquarema.rj.gov.br>';

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth:
        smtpUser && smtpPass
          ? { user: smtpUser, pass: smtpPass }
          : undefined,
    });

    const replyTo = this.contato();
    await transporter.sendMail({ from: smtpFrom, ...(replyTo ? { replyTo } : {}), ...mensagem });
  }
}
