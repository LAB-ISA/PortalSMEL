import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Noticia } from '@festival-de-verao/shared-types';
import { NoticiasService } from './noticias.service';

// O site chega aqui sempre pelo IP do servidor do Next: sem limite por IP.
@SkipThrottle()
@ApiTags('Notícias')
@Controller('noticias')
export class NoticiasController {
  constructor(private readonly noticias: NoticiasService) {}

  @Get()
  @ApiOperation({ summary: 'Lista as notícias publicadas, da mais nova para a mais antiga' })
  listar(): Promise<Noticia[]> {
    return this.noticias.listar();
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Busca uma notícia publicada pelo slug' })
  buscar(@Param('slug') slug: string): Promise<Noticia> {
    return this.noticias.buscar(slug);
  }
}
