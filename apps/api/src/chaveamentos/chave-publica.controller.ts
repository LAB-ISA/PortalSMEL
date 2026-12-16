import { Controller, Get, Header, Param, Sse, UseGuards, type MessageEvent } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { AoVivoEvento, MinhaChave, VersaoAoVivo } from '@festival-de-verao/shared-types';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import type { Observable } from 'rxjs';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import { ChavePublicaService } from './chave-publica.service';

// Muita gente atrás do mesmo IP (Wi-Fi do ginásio, servidor do Next): sem limite de pedidos. São dois limites
// (app.module), e `@SkipThrottle()` sozinho só dispensa o "default".
@SkipThrottle({ default: true, ip: true })
@ApiTags('Eventos')
@Controller('eventos')
export class AoVivoController {
  constructor(private readonly chaves: ChavePublicaService) {}

  @Get(':slug/ao-vivo')
  @ApiOperation({ summary: 'Placar ao vivo: por categoria, as próximas partidas e os últimos resultados do chaveamento' })
  aoVivo(@Param('slug') slug: string): Promise<AoVivoEvento> {
    return this.chaves.aoVivo(slug);
  }

  @Get(':slug/ao-vivo/versao')
  // Curtíssimo: um proxy pode responder por alguns segundos sem chegar à API (a página pergunta a cada 10 s).
  @Header('Cache-Control', 'public, max-age=3')
  @ApiOperation({ summary: 'Versão do placar ao vivo: muda quando algo muda. A página só se remonta quando ela muda.' })
  versao(@Param('slug') slug: string): Promise<VersaoAoVivo> {
    return this.chaves.versaoAoVivo(slug);
  }

  @Sse(':slug/ao-vivo/avisos')
  @ApiOperation({ summary: 'Aviso em tempo real (SSE): a versão do placar ao vivo, sempre que muda' })
  avisos(@Param('slug') slug: string): Observable<MessageEvent> {
    return this.chaves.avisos(slug);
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
