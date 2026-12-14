import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ParticipacaoHistorico } from '@festival-de-verao/shared-types';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import type { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import { HistoricoAtletaService } from './historico-atleta.service';

@ApiTags('Minha conta')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtGuard)
@Controller('users/me/historico')
export class HistoricoAtletaController {
  constructor(private readonly historico: HistoricoAtletaService) {}

  @Get()
  @ApiOperation({ summary: 'Histórico do atleta: participações confirmadas da pessoa e dos dependentes' })
  listar(@CurrentUser() user: AuthenticatedUser): Promise<ParticipacaoHistorico[]> {
    return this.historico.listar(user.id);
  }
}
