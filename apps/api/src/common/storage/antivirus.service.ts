import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as net from 'net';

const PEDACO = 64 * 1024;
const MENSAGEM_FORA_DO_AR =
  'Não foi possível verificar o arquivo agora. Tente de novo em alguns minutos.';

/**
 * Verifica os documentos enviados com o ClamAV (clamd), pelo protocolo INSTREAM via TCP, antes de gravar. A equipe
 * abre esses arquivos no painel, então um PDF com vírus não pode entrar.
 *
 * Desligado sem CLAMAV_HOST (desenvolvimento). Ligado, recusa o arquivo com vírus e também recusa quando o antivírus
 * não responde: nada entra sem ser verificado.
 */
@Injectable()
export class AntivirusService {
  private readonly logger = new Logger(AntivirusService.name);
  private readonly host: string;
  private readonly porta: number;
  private readonly tempoLimiteMs: number;

  constructor(configService: ConfigService) {
    this.host = (configService.get<string>('CLAMAV_HOST') || '').trim();
    this.porta = Number(configService.get<string>('CLAMAV_PORT')) || 3310;
    this.tempoLimiteMs = Number(configService.get<string>('CLAMAV_TIMEOUT_MS')) || 30_000;
    if (!this.host && configService.get<string>('NODE_ENV') === 'production') {
      this.logger.warn(
        'CLAMAV_HOST não configurado: os documentos enviados NÃO passam por antivírus (veja infra/README.md).',
      );
    }
  }

  get ativo(): boolean {
    return this.host.length > 0;
  }

  async verificar(arquivo: Buffer): Promise<void> {
    if (!this.ativo) return;

    let resposta: string;
    try {
      resposta = await this.instream(arquivo);
    } catch (erro) {
      this.logger.error(`Antivírus indisponível: ${(erro as Error).message}`);
      throw new ServiceUnavailableException(MENSAGEM_FORA_DO_AR);
    }

    if (/\bOK$/.test(resposta)) return;
    if (/FOUND$/.test(resposta)) {
      this.logger.warn(`Arquivo recusado pelo antivírus: ${resposta}`);
      throw new BadRequestException(
        'O arquivo foi recusado pelo antivírus. Envie outra cópia do documento (por exemplo, uma foto).',
      );
    }
    this.logger.error(`Resposta inesperada do antivírus: ${resposta}`);
    throw new ServiceUnavailableException(MENSAGEM_FORA_DO_AR);
  }

  private instream(arquivo: Buffer): Promise<string> {
    return new Promise((resolver, rejeitar) => {
      const socket = net.createConnection({ host: this.host, port: this.porta });
      const partes: Buffer[] = [];
      let terminou = false;
      const fim = (erro: Error | null, texto?: string) => {
        if (terminou) return;
        terminou = true;
        socket.destroy();
        if (erro) rejeitar(erro);
        else resolver(texto ?? '');
      };

      socket.setTimeout(this.tempoLimiteMs, () => fim(new Error('tempo limite')));
      socket.on('error', (erro) => fim(erro));
      socket.on('data', (parte) => partes.push(parte));
      socket.on('end', () => fim(null, Buffer.concat(partes).toString('utf8').replace(/\0/g, '').trim()));
      socket.on('connect', () => {
        socket.write('zINSTREAM\0');
        for (let pos = 0; pos < arquivo.length; pos += PEDACO) {
          const pedaco = arquivo.subarray(pos, pos + PEDACO);
          const tamanho = Buffer.alloc(4);
          tamanho.writeUInt32BE(pedaco.length, 0);
          socket.write(tamanho);
          socket.write(pedaco);
        }
        socket.write(Buffer.alloc(4));
      });
    });
  }
}
