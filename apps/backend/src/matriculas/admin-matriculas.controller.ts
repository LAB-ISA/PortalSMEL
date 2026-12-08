import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { MatriculaAdmin } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { MatriculasService } from './matriculas.service';

// Projetos são só do ADMIN (gestor de modalidade cuida do Festival).
@ApiTags('Matrículas (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN)
@Controller('admin/projetos/:slug/matriculas')
export class AdminMatriculasController {
  constructor(private readonly matriculas: MatriculasService) {}

  @Get()
  @ApiOperation({ summary: 'Matrículas das turmas do projeto, por turma e ordem de chegada' })
  listar(@Param('slug') slug: string): Promise<MatriculaAdmin[]> {
    return this.matriculas.listarDoProjeto(slug);
  }
}
