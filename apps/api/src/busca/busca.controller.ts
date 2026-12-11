import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { RespostaBusca } from '@festival-de-verao/shared-types';
import { BuscaService } from './busca.service';

@ApiTags('Busca')
@Controller('busca')
export class BuscaController {
  constructor(private readonly busca: BuscaService) {}

  @Get()
  @ApiOperation({ summary: 'Procura em eventos, modalidades, projetos e notícias publicados (até 8 de cada)' })
  @ApiQuery({ name: 'q', example: 'surf itaúna' })
  buscar(@Query('q') q?: string): Promise<RespostaBusca> {
    return this.busca.buscar(typeof q === 'string' ? q : '');
  }
}
