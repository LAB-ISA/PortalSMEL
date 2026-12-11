import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Resultado } from '@festival-de-verao/shared-types';
import { ResultadosService } from './resultados.service';

// O site chega aqui sempre pelo IP do servidor do Next: sem limite por IP.
@SkipThrottle()
@ApiTags('Resultados')
@Controller('resultados')
export class ResultadosController {
  constructor(private readonly resultados: ResultadosService) {}

  @Get()
  @ApiQuery({ name: 'evento', required: true })
  @ApiOperation({ summary: 'Resultados publicados de um evento publicado' })
  listar(@Query('evento') evento?: string): Promise<Resultado[]> {
    if (!evento) throw new BadRequestException('Informe o evento.');
    return this.resultados.listar(evento);
  }
}
