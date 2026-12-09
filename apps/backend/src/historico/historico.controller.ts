import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { PaginaHistoricoAdmin } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { ListarHistoricoQuery } from './historico.dto';
import { HistoricoService } from './historico.service';

// Só ADMIN: o histórico mostra o trabalho de todos os gestores.
@ApiTags('Histórico (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN)
@Controller('admin/historico')
export class HistoricoController {
  constructor(private readonly historico: HistoricoService) {}

  @Get()
  @ApiOperation({ summary: 'Ações do painel, das mais recentes para as mais antigas (50 por página)' })
  listar(@Query() query: ListarHistoricoQuery): Promise<PaginaHistoricoAdmin> {
    return this.historico.listar(query);
  }
}
