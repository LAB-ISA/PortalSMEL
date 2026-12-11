import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { FotoCapa, Redes } from '@festival-de-verao/shared-types';
import { SiteService } from './site.service';

// O site chega aqui sempre pelo IP do servidor do Next: sem limite por IP.
@SkipThrottle()
@ApiTags('Site')
@Controller()
export class SiteController {
  constructor(private readonly site: SiteService) {}

  @Get('fotos')
  @ApiOperation({ summary: 'Fotos de capa das páginas (as que não vierem usam a padrão do site)' })
  fotos(): Promise<FotoCapa[]> {
    return this.site.fotos();
  }

  @Get('redes')
  @ApiOperation({ summary: 'Instagram da Secretaria (null = o site não mostra Instagram)' })
  redes(): Promise<Redes> {
    return this.site.redes();
  }
}
