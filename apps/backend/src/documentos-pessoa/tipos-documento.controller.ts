import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { TipoDocumentoResumo } from '@festival-de-verao/shared-types';
import { DocumentosPessoaService } from './documentos-pessoa.service';

@ApiTags('Tipos de documento')
@Controller('tipos-documento')
export class TiposDocumentoController {
  constructor(private readonly service: DocumentosPessoaService) {}

  @Get()
  @ApiOperation({ summary: 'Lista os tipos de documento ativos (público)' })
  listar(): Promise<TipoDocumentoResumo[]> {
    return this.service.listarTipos();
  }
}
