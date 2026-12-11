import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { PrestacaoContasEvento } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { PrestacaoContasService } from './prestacao-contas.service';

@ApiTags('Prestação de contas (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Controller('admin/eventos/:slug/prestacao-contas')
export class PrestacaoContasController {
  constructor(private readonly service: PrestacaoContasService) {}

  @Get()
  @ApiOperation({
    summary:
      'Atletas confirmados por modalidade, idade, gênero, bairro e cidade; presença contra inscrição; comparação entre edições',
  })
  gerar(@CurrentAdmin() admin: AuthenticatedAdmin, @Param('slug') slug: string): Promise<PrestacaoContasEvento> {
    return this.service.gerar(admin, slug);
  }
}
