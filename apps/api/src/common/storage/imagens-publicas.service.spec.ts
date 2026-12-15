import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import sharp from 'sharp';
import { ImagensPublicasService } from './imagens-publicas.service';

describe('ImagensPublicasService', () => {
  let pasta: string;
  let servico: ImagensPublicasService;

  function criar(extra: Record<string, string> = {}) {
    const config = {
      get: (chave: string) =>
        ({ PUBLIC_STORAGE_PATH: pasta, ...extra })[chave],
    } as unknown as ConfigService;
    return new ImagensPublicasService(config);
  }

  const png = (largura: number) =>
    sharp({
      create: {
        width: largura,
        height: 10,
        channels: 3,
        background: { r: 200, g: 30, b: 30 },
      },
    })
      .png()
      .toBuffer();

  beforeAll(() => {
    // No Windows, o cache do libvips mantém o arquivo aberto e trava o rmSync do afterEach
    sharp.cache(false);
  });

  beforeEach(() => {
    pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'publico-'));
    servico = criar();
  });

  afterEach(() => {
    fs.rmSync(pasta, { recursive: true, force: true });
  });

  it('converte um PNG pequeno em .webp', async () => {
    const nome = await servico.salvar(await png(100));
    expect(nome).toMatch(/^[0-9a-f-]{36}\.webp$/);
    const meta = await sharp(path.join(pasta, nome)).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(100);
  });

  it('limita a largura a 1920 px', async () => {
    const nome = await servico.salvar(await png(3000));
    const meta = await sharp(path.join(pasta, nome)).metadata();
    expect(meta.width).toBe(1920);
  });

  it('recusa PDF com 400', async () => {
    await expect(
      servico.salvar(Buffer.from('%PDF-1.4 conteudo')),
    ).rejects.toMatchObject({
      status: 400,
      message: 'Envie uma foto em JPG, PNG ou WebP.',
    });
  });

  it('recusa mais de 5 MB com 413', async () => {
    const grande = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff]),
      Buffer.alloc(5 * 1024 * 1024),
    ]);
    await expect(servico.salvar(grande)).rejects.toMatchObject({
      status: 413,
      message: 'A foto passa de 5 MB. Reduza o tamanho e tente de novo.',
    });
  });

  it('recusa arquivo vazio', async () => {
    await expect(servico.salvar(Buffer.alloc(0))).rejects.toMatchObject({
      status: 400,
    });
  });

  it.each(['../.env', 'a/b.webp', 'x.png'])('abrir(%s) dá 404', (nome) => {
    expect(() => servico.abrir(nome)).toThrow(
      expect.objectContaining({ status: 404 }),
    );
  });

  it('abrir de nome válido inexistente dá 404', () => {
    expect(() =>
      servico.abrir('00000000-0000-0000-0000-000000000000.webp'),
    ).toThrow(expect.objectContaining({ status: 404 }));
  });

  it('abre o arquivo salvo e exclui, ignorando null e ausente', async () => {
    const nome = await servico.salvar(await png(50));
    const stream = servico.abrir(nome);
    await new Promise<void>((ok) => {
      stream.on('close', () => ok());
      stream.resume();
    });
    await servico.excluir(nome);
    expect(fs.existsSync(path.join(pasta, nome))).toBe(false);
    await servico.excluir(nome);
    await servico.excluir(null);
  });

  it('monta a url com o prefixo configurado', () => {
    expect(servico.url(null)).toBeNull();
    expect(servico.url('a.webp')).toBe('/arquivos/publicos/a.webp');
    expect(criar({ PUBLIC_FILES_URL: 'https://x.com/f' }).url('a.webp')).toBe(
      'https://x.com/f/a.webp',
    );
  });

  it('salvarComMiniatura grava a foto e uma miniatura de 640 px', async () => {
    const { arquivo, miniatura } = await servico.salvarComMiniatura(await png(2000));
    expect(arquivo).toMatch(/^[0-9a-f-]{36}\.webp$/);
    expect(miniatura).toMatch(/^[0-9a-f-]{36}\.webp$/);
    expect(miniatura).not.toBe(arquivo);
    expect((await sharp(path.join(pasta, arquivo)).metadata()).width).toBe(1920);
    expect((await sharp(path.join(pasta, miniatura)).metadata()).width).toBe(640);
  });

  it('salvarComMiniatura recusa arquivo que não é imagem e não grava nada', async () => {
    await expect(servico.salvarComMiniatura(Buffer.from('não é foto'))).rejects.toThrow(
      'Envie uma foto em JPG, PNG ou WebP.',
    );
    expect(fs.readdirSync(pasta)).toEqual([]);
  });
});
