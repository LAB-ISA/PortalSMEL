import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Projeto } from '@festival-de-verao/shared-types';
import { ProjetosService } from './projetos.service';

// O site chega aqui sempre pelo IP do servidor do Next: sem limite por IP.
@SkipThrottle()
@ApiTags('Projetos')
@Controller('projetos')
export class ProjetosController {
  constructor(private readonly projetos: ProjetosService) {}

  @Get()
  @ApiOperation({ summary: 'Lista os projetos ativos com suas turmas' })
  listar(): Promise<Projeto[]> {
    return this.projetos.listar();
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Busca um projeto ativo pelo slug' })
  buscar(@Param('slug') slug: string): Promise<Projeto> {
    return this.projetos.buscar(slug);
  }
}
