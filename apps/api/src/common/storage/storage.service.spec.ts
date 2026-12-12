import {
  BadRequestException,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { AntivirusService } from './antivirus.service';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  let service: StorageService;
  let tempDir: string;
  const antivirus = { verificar: jest.fn().mockResolvedValue(undefined) };

  async function lerStreamParaBuffer(stream: fs.ReadStream): Promise<Buffer> {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fv-storage-test-'));

    const mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'PRIVATE_STORAGE_PATH') return tempDir;
        if (key === 'MAX_UPLOAD_SIZE_BYTES') return '1048576';
        return undefined;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: AntivirusService, useValue: antivirus },
      ],
    }).compile();

    service = module.get<StorageService>(StorageService);
    antivirus.verificar.mockReset().mockResolvedValue(undefined);
  });

  it('passa o arquivo pelo antivírus antes de gravar; recusado, não grava nada', async () => {
    const pdf = Buffer.from('%PDF-1.4 conteudo');
    await service.salvarArquivo(pdf);
    expect(antivirus.verificar).toHaveBeenCalledWith(pdf);

    antivirus.verificar.mockRejectedValueOnce(new BadRequestException('O arquivo foi recusado pelo antivírus.'));
    const antes = fs.readdirSync(tempDir).length;
    await expect(service.salvarArquivo(pdf)).rejects.toThrow('antivírus');
    expect(fs.readdirSync(tempDir).length).toBe(antes);
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('deve aceitar, gravar, ler por stream e excluir arquivos reais JPG, PNG, WEBP e PDF', async () => {
    const amostras = [
      {
        buf: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
        mime: 'image/jpeg',
        ext: '.jpg',
      },
      {
        buf: Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
        ]),
        mime: 'image/png',
        ext: '.png',
      },
      {
        buf: Buffer.from('RIFF1234WEBPdados', 'ascii'),
        mime: 'image/webp',
        ext: '.webp',
      },
      {
        buf: Buffer.from('%PDF-1.7\nconteudo', 'ascii'),
        mime: 'application/pdf',
        ext: '.pdf',
      },
    ];

    const caminhos: string[] = [];

    for (const amostra of amostras) {
      const salvo = await service.salvarArquivo(amostra.buf);
      expect(salvo.mimeType).toBe(amostra.mime);
      expect(salvo.tamanhoBytes).toBe(amostra.buf.length);
      expect(salvo.caminhoArquivo.endsWith(amostra.ext)).toBe(true);

      const lido = await lerStreamParaBuffer(
        service.abrirStreamLeitura(salvo.caminhoArquivo),
      );
      expect(lido.equals(amostra.buf)).toBe(true);
      caminhos.push(salvo.caminhoArquivo);
    }

    await service.excluirArquivos(caminhos);

    for (const caminho of caminhos) {
      expect(fs.existsSync(path.join(tempDir, caminho))).toBe(false);
    }
  });

  it('deve rejeitar arquivo vazio e arquivo maior que 1 MB', async () => {
    await expect(service.salvarArquivo(Buffer.alloc(0))).rejects.toThrow(
      BadRequestException,
    );

    const maiorQueUmMb = Buffer.alloc(1_048_577, 0xff);
    maiorQueUmMb[0] = 0xff;
    maiorQueUmMb[1] = 0xd8;
    maiorQueUmMb[2] = 0xff;

    await expect(service.salvarArquivo(maiorQueUmMb)).rejects.toThrow(
      new PayloadTooLargeException(
        'O arquivo excede o limite máximo permitido de 1 MB.',
      ),
    );
    expect(service.getMaxUploadBytes()).toBe(1_048_576);
  });

  it('deve formatar dinamicamente o limite configurado em MAX_UPLOAD_SIZE_BYTES', async () => {
    const customConfig = {
      get: jest.fn((key: string) => {
        if (key === 'PRIVATE_STORAGE_PATH') return tempDir;
        if (key === 'MAX_UPLOAD_SIZE_BYTES') return '2097152';
        return undefined;
      }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
        { provide: ConfigService, useValue: customConfig },
        { provide: AntivirusService, useValue: antivirus },
      ],
    }).compile();

    const customService = module.get<StorageService>(StorageService);
    expect(customService.getMaxUploadBytes()).toBe(2_097_152);

    const maiorQue2Mb = Buffer.alloc(2_097_153, 0xff);
    maiorQue2Mb[0] = 0xff;
    maiorQue2Mb[1] = 0xd8;
    maiorQue2Mb[2] = 0xff;

    await expect(customService.salvarArquivo(maiorQue2Mb)).rejects.toThrow(
      new PayloadTooLargeException(
        'O arquivo excede o limite máximo permitido de 2 MB.',
      ),
    );
  });

  it('deve rejeitar conteúdo inválido disfarçado (magic bytes inválidos)', async () => {
    const fakeScript = Buffer.from('#!/bin/sh\nrm -rf /', 'ascii');
    await expect(service.salvarArquivo(fakeScript)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('deve bloquear tentativas de path traversal e lançar NotFoundException se arquivo não existir', async () => {
    expect(() => service.abrirStreamLeitura('../.env')).toThrow(
      BadRequestException,
    );
    expect(() => service.abrirStreamLeitura('..\\package.json')).toThrow(
      BadRequestException,
    );
    expect(() => service.abrirStreamLeitura('/etc/passwd')).toThrow(
      BadRequestException,
    );
    expect(() => service.abrirStreamLeitura('nao-existe.pdf')).toThrow(
      NotFoundException,
    );

    await expect(
      service.excluirArquivos(['../.env', 'nao-existe-mesmo.jpg']),
    ).resolves.toBeUndefined();
  });
});
