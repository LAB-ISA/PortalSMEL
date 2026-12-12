import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as net from 'net';
import { AntivirusService } from './antivirus.service';

/** clamd de mentira: lê o INSTREAM inteiro e responde conforme o conteúdo recebido. */
function clamdFalso(responder: (conteudo: Buffer) => string | null): Promise<{ porta: number; fechar: () => Promise<void>; recebido: Buffer[] }> {
  const recebido: Buffer[] = [];
  const servidor = net.createServer((sock) => {
    let dados = Buffer.alloc(0);
    sock.on('data', (parte) => {
      dados = Buffer.concat([dados, parte]);
      const comando = 'zINSTREAM\0';
      if (dados.length < comando.length) return;
      let pos = comando.length;
      const pedacos: Buffer[] = [];
      while (pos + 4 <= dados.length) {
        const tamanho = dados.readUInt32BE(pos);
        if (tamanho === 0) {
          const conteudo = Buffer.concat(pedacos);
          recebido.push(conteudo);
          const resposta = responder(conteudo);
          if (resposta === null) return; // não responde: simula travamento
          sock.end(`${resposta}\0`);
          return;
        }
        if (pos + 4 + tamanho > dados.length) return;
        pedacos.push(dados.subarray(pos + 4, pos + 4 + tamanho));
        pos += 4 + tamanho;
      }
    });
  });
  return new Promise((ok) =>
    servidor.listen(0, '127.0.0.1', () =>
      ok({
        porta: (servidor.address() as net.AddressInfo).port,
        recebido,
        fechar: () => new Promise((f) => servidor.close(() => f())),
      }),
    ),
  );
}

function config(valores: Record<string, string | undefined>): ConfigService {
  return { get: jest.fn((k: string) => valores[k]) } as unknown as ConfigService;
}

describe('AntivirusService', () => {
  it('sem CLAMAV_HOST fica desligado e deixa passar', async () => {
    const av = new AntivirusService(config({}));
    expect(av.ativo).toBe(false);
    await expect(av.verificar(Buffer.from('qualquer coisa'))).resolves.toBeUndefined();
  });

  it('arquivo limpo passa, e o conteúdo inteiro chega ao clamd', async () => {
    const clamd = await clamdFalso(() => 'stream: OK');
    try {
      const av = new AntivirusService(config({ CLAMAV_HOST: '127.0.0.1', CLAMAV_PORT: String(clamd.porta) }));
      const arquivo = Buffer.alloc(200_000, 7);
      await expect(av.verificar(arquivo)).resolves.toBeUndefined();
      expect(clamd.recebido[0].equals(arquivo)).toBe(true);
    } finally {
      await clamd.fechar();
    }
  });

  it('arquivo com vírus é recusado com mensagem para a pessoa', async () => {
    const clamd = await clamdFalso(() => 'stream: Eicar-Test-Signature FOUND');
    try {
      const av = new AntivirusService(config({ CLAMAV_HOST: '127.0.0.1', CLAMAV_PORT: String(clamd.porta) }));
      await expect(av.verificar(Buffer.from('X5O!P%@AP'))).rejects.toThrow(BadRequestException);
    } finally {
      await clamd.fechar();
    }
  });

  it('antivírus fora do ar recusa o envio (nada entra sem verificação)', async () => {
    const clamd = await clamdFalso(() => 'stream: OK');
    const porta = clamd.porta;
    await clamd.fechar();
    const av = new AntivirusService(config({ CLAMAV_HOST: '127.0.0.1', CLAMAV_PORT: String(porta) }));
    await expect(av.verificar(Buffer.from('abc'))).rejects.toThrow(ServiceUnavailableException);
  });

  it('antivírus travado: desiste no tempo limite e recusa', async () => {
    const clamd = await clamdFalso(() => null);
    try {
      const av = new AntivirusService(
        config({ CLAMAV_HOST: '127.0.0.1', CLAMAV_PORT: String(clamd.porta), CLAMAV_TIMEOUT_MS: '200' }),
      );
      await expect(av.verificar(Buffer.from('abc'))).rejects.toThrow(ServiceUnavailableException);
    } finally {
      await clamd.fechar();
    }
  });

  it('resposta de erro do clamd recusa o envio', async () => {
    const clamd = await clamdFalso(() => 'INSTREAM size limit exceeded. ERROR');
    try {
      const av = new AntivirusService(config({ CLAMAV_HOST: '127.0.0.1', CLAMAV_PORT: String(clamd.porta) }));
      await expect(av.verificar(Buffer.from('abc'))).rejects.toThrow(ServiceUnavailableException);
    } finally {
      await clamd.fechar();
    }
  });
});
