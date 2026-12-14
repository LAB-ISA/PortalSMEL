import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { GaleriaEvento } from '@festival-de-verao/shared-types';
import { GaleriaService } from './galeria.service';

@ApiTags('Galeria de fotos')
@SkipThrottle()
@Controller('eventos')
export class GaleriaController {
  constructor(private readonly galeria: GaleriaService) {}

  @Get(':slug/fotos')
  @ApiQuery({ name: 'modalidade', required: false })
  @ApiOperation({ summary: 'Fotos do evento publicado (mais recentes primeiro) e o link do álbum completo' })
  listar(@Param('slug') slug: string, @Query('modalidade') modalidade?: string): Promise<GaleriaEvento> {
    return this.galeria.listarPublica(slug, modalidade || undefined);
  }
}
