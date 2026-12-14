import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AvaliacaoInscricao, ResumoAvaliacoes } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import type { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import type { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import { AvaliarInscricaoDto, ResumoAvaliacoesQuery } from './avaliacoes.dto';
import { AvaliacoesService } from './avaliacoes.service';

@ApiTags('Inscrições')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtGuard)
@Controller('inscricoes')
export class AvaliacoesController {
  constructor(private readonly avaliacoes: AvaliacoesService) {}

  @Post(':id/avaliacao')
  @ApiOperation({ summary: 'Pesquisa de satisfação (responsável, depois da prova, com presença marcada)' })
  avaliar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: AvaliarInscricaoDto,
  ): Promise<AvaliacaoInscricao> {
    return this.avaliacoes.avaliar(user.id, id, dto);
  }
}

@ApiTags('Satisfação (painel)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Controller('admin/avaliacoes')
export class AdminAvaliacoesController {
  constructor(private readonly avaliacoes: AvaliacoesService) {}

  @Get()
  @ApiOperation({ summary: 'Resumo da pesquisa de satisfação por modalidade do evento' })
  resumo(@CurrentAdmin() admin: AuthenticatedAdmin, @Query() q: ResumoAvaliacoesQuery): Promise<ResumoAvaliacoes> {
    return this.avaliacoes.resumo(admin, q.evento);
  }
}
