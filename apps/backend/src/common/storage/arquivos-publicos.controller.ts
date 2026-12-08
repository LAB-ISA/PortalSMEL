import {
  Controller,
  Get,
  Param,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { ImagensPublicasService } from './imagens-publicas.service';

@SkipThrottle()
@Controller('publico/arquivos')
export class ArquivosPublicosController {
  constructor(private readonly imagens: ImagensPublicasService) {}

  @Get(':nome')
  obter(
    @Param('nome') nome: string,
    @Res({ passthrough: true }) res: Response,
  ): StreamableFile {
    const stream = this.imagens.abrir(nome);
    res.set({
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    return new StreamableFile(stream);
  }
}
