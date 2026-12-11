import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { AoVivoEvento, MinhaChave } from '@festival-de-verao/shared-types';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import { ChavePublicaService } from './chave-publica.service';

// O site chega aqui sempre pelo IP do servidor do Next: sem limite por IP.
@SkipThrottle()
@ApiTags('Eventos')
@Controller('eventos')
export class AoVivoController {
  constructor(private readonly chaves: ChavePublicaService) {}

  @Get(':slug/ao-vivo')
  @ApiOperation({ summary: 'Placar ao vivo: por categoria, as próximas partidas e os últimos resultados do chaveamento' })
  aoVivo(@Param('slug') slug: string): Promise<AoVivoEvento> {
    return this.chaves.aoVivo(slug);
  }
}

@ApiTags('Inscrições')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtGuard)
@Controller('inscricoes')
export class MinhaChaveController {
  constructor(private readonly chaves: ChavePublicaService) {}

  @Get('minhas/:id/chave')
  @ApiOperation({ summary: 'Minha chave: contra quem joga, hora e quadra, e o placar das partidas' })
  minha(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUuidPtPipe) id: string): Promise<MinhaChave> {
    return this.chaves.minha(user.id, id);
  }
}
