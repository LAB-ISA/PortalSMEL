import { NotFoundException, StreamableFile } from '@nestjs/common';
import { Readable } from 'stream';
import { ArquivosPublicosController } from './arquivos-publicos.controller';
import { ImagensPublicasService } from './imagens-publicas.service';

describe('ArquivosPublicosController', () => {
  it('não sofre rate limit (SkipThrottle)', () => {
    expect(
      Reflect.getMetadata('THROTTLER:SKIPdefault', ArquivosPublicosController),
    ).toBe(true);
  });

  it('devolve a imagem com cabeçalhos de cache imutável', () => {
    const imagens = {
      abrir: jest.fn().mockReturnValue(Readable.from(['x'])),
    } as unknown as ImagensPublicasService;
    const res = { set: jest.fn() };
    const controller = new ArquivosPublicosController(imagens);
    const out = controller.obter('a.webp', res as never);
    expect(out).toBeInstanceOf(StreamableFile);
    expect(res.set).toHaveBeenCalledWith({
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
  });

  it('propaga 404 de nome inválido', () => {
    const imagens = {
      abrir: jest.fn(() => {
        throw new NotFoundException();
      }),
    } as unknown as ImagensPublicasService;
    const controller = new ArquivosPublicosController(imagens);
    expect(() => controller.obter('../.env', { set: jest.fn() } as never)).toThrow(
      NotFoundException,
    );
  });
});
