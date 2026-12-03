import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  ModalidadePublicaDto,
  ModalidadesService,
} from './modalidades.service';

@ApiTags('Modalidades')
@Controller('modalidades')
export class ModalidadesController {
  constructor(private readonly modalidadesService: ModalidadesService) {}

  @Get()
  @ApiOperation({
    summary:
      'Lista todas as modalidades ativas com categorias e disponibilidade de vagas',
  })
  listarPublicas(): Promise<ModalidadePublicaDto[]> {
    return this.modalidadesService.listarPublicas();
  }

  @Get(':slug')
  @ApiOperation({
    summary: 'Busca os detalhes de uma modalidade e suas categorias pelo slug',
  })
  @ApiParam({
    name: 'slug',
    example: 'volei-de-praia',
    description: 'Identificador amigável da modalidade na URL',
  })
  buscarPorSlug(@Param('slug') slug: string): Promise<ModalidadePublicaDto> {
    return this.modalidadesService.buscarPublicaPorSlug(slug);
  }
}
