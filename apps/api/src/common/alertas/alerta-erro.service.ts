import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../../mail/mail.service';

export interface ErroInterno {
  metodo: string;
  /** Rota do código (`/api/inscricoes/:id`), nunca o endereço digitado: ele pode ter token na URL. */
  rota: string;
  status: number;
  mensagem: string;
  stack?: string;
}

const HORA_MS = 60 * 60 * 1000;
const MAX_POR_HORA = 10;
const FUSO = 'America/Sao_Paulo';

function dataHoraBr(d: Date): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('pt-BR', {
      timeZone: FUSO,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}

const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Avisa por e-mail a equipe técnica (`ALERTA_EMAIL`, separados por vírgula) quando a API devolve erro 5xx. Sem serviço
 * externo: nada sai do servidor além do e-mail, e ele leva só a rota, a mensagem e o começo da pilha, nunca o corpo do
 * pedido nem dados da pessoa. O mesmo erro avisa uma vez por hora e há um teto de 10 e-mails por hora.
 */
@Injectable()
export class AlertaErroService {
  private readonly logger = new Logger(AlertaErroService.name);
  private readonly vistos = new Map<string, { ultimoAviso: number; repeticoes: number }>();
  private enviadosNaHora: number[] = [];

  constructor(
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  async registrar(erro: ErroInterno, agora: Date = new Date()): Promise<void> {
    const destinos = (this.config.get<string>('ALERTA_EMAIL') ?? '')
      .split(',')
      .map((e) => e.trim())
      .filter((e) => e.includes('@'));
    if (!destinos.length) return;

    const t = agora.getTime();
    this.limpar(t);
    // Número não distingue um erro do outro (porta, id, contagem), então não entra na chave.
    const chave = `${erro.metodo} ${erro.rota} ${erro.status} ${erro.mensagem.replace(/\d+/g, '#').slice(0, 120)}`;
    const visto = this.vistos.get(chave);
    if (visto && t - visto.ultimoAviso < HORA_MS) {
      visto.repeticoes += 1;
      return;
    }
    if (this.enviadosNaHora.length >= MAX_POR_HORA) return;

    const repeticoes = visto?.repeticoes ?? 0;
    this.vistos.set(chave, { ultimoAviso: t, repeticoes: 0 });
    this.enviadosNaHora.push(t);

    const titulo = `${erro.metodo} ${erro.rota}`;
    const pilha = (erro.stack ?? '').split('\n').slice(0, 10).join('\n');
    const texto = [
      `Erro ${erro.status} em ${titulo}`,
      `Quando: ${dataHoraBr(agora)} (Brasília)`,
      `Mensagem: ${erro.mensagem}`,
      repeticoes ? `Repetiu ${repeticoes} vezes desde o último aviso.` : '',
      '',
      pilha,
      '',
      'Veja os detalhes com `pm2 logs`. Este aviso não repete o mesmo erro por 1 hora.',
    ]
      .filter((l, i, todas) => l !== '' || todas[i - 1] !== '')
      .join('\n');
    try {
      await this.mail.enviarMensagem({
        to: destinos.join(', '),
        subject: `[Portal Esporte e Lazer] Erro ${erro.status} em ${titulo}`,
        text: texto,
        html: `<pre style="font-family:monospace;white-space:pre-wrap">${escapar(texto)}</pre>`,
      });
    } catch (e) {
      this.logger.error(`Não foi possível mandar o alerta de erro por e-mail: ${(e as Error).message}`);
    }
  }

  private limpar(agora: number): void {
    this.enviadosNaHora = this.enviadosNaHora.filter((t) => agora - t < HORA_MS);
    for (const [chave, v] of this.vistos) if (agora - v.ultimoAviso > 24 * HORA_MS) this.vistos.delete(chave);
  }
}
