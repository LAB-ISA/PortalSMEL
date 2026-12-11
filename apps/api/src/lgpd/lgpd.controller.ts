import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { MensagemApi } from '@festival-de-verao/shared-types';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import { ExcluirContaDto } from './excluir-conta.dto';
import { LgpdService } from './lgpd.service';

@ApiTags('Privacidade (LGPD)')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtGuard)
@Controller('users/me')
export class LgpdController {
  constructor(private readonly lgpd: LgpdService) {}

  @Post('excluir')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @ApiOperation({
    summary:
      'Exclui a própria conta: cancela inscrições e matrículas ativas, apaga os documentos e anonimiza os dados (pede a senha)',
  })
  excluir(@CurrentUser() user: AuthenticatedUser, @Body() dto: ExcluirContaDto): Promise<MensagemApi> {
    return this.lgpd.excluirConta(user.id, dto.senha);
  }
}
