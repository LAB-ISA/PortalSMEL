import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { PrivacidadePublica } from '@festival-de-verao/shared-types';
import { diasDeRetencao } from './retencao-documentos.service';

/**
 * Números da política de privacidade lidos da configuração, para o texto de `/privacidade` nunca prometer um prazo
 * diferente do que a rotina de apagar documentos cumpre.
 */
@ApiTags('Privacidade (LGPD)')
@Controller('privacidade')
export class PrivacidadeController {
  @Get()
  @ApiOperation({ summary: 'Prazo (em dias) para apagar documentos sem uso, como a rotina diária aplica' })
  obter(): PrivacidadePublica {
    return { diasRetencaoDocumentos: diasDeRetencao(process.env.DOCUMENTOS_RETENCAO_DIAS) };
  }
}
