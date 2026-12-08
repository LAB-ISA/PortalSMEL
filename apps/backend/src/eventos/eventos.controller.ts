import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Evento, Modalidade } from '@festival-de-verao/shared-types';
import { EventosService } from './eventos.service';

// O site chega aqui sempre pelo IP do servidor do Next: sem limite por IP.
@SkipThrottle()
@ApiTags('Eventos')
@Controller('eventos')
export class EventosController {
  constructor(private readonly eventos: EventosService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista os eventos publicados com modalidades ativas e categorias',
  })
  listar(): Promise<Evento[]> {
    return this.eventos.listar();
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Busca um evento publicado pelo slug' })
  buscar(@Param('slug') slug: string): Promise<Evento> {
    return this.eventos.buscar(slug);
  }

  @Get(':slug/modalidades/:modalidade')
  @ApiOperation({ summary: 'Busca uma modalidade ativa de um evento publicado' })
  buscarModalidade(
    @Param('slug') slug: string,
    @Param('modalidade') modalidade: string,
  ): Promise<Modalidade> {
    return this.eventos.buscarModalidade(slug, modalidade);
  }
}
