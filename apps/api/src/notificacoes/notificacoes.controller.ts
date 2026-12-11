import { Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { NotificacoesDaConta } from '@festival-de-verao/shared-types';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import { NotificacoesService } from './notificacoes.service';

@ApiTags('Notificações (conta)')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtGuard)
@Controller('users/me/notificacoes')
export class NotificacoesController {
  constructor(private readonly service: NotificacoesService) {}

  @Get()
  @ApiOperation({ summary: 'Notificações de quem está logado: prova, documentos, vagas, inscrições e avisos' })
  listar(@CurrentUser() user: AuthenticatedUser): Promise<NotificacoesDaConta> {
    return this.service.listar(user.id);
  }

  @Post('lidas')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Marca todas as notificações como lidas' })
  marcarLidas(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.service.marcarLidas(user.id);
  }
}
