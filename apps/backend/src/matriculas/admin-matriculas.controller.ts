import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { MatriculaAdmin } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { CancelarMatriculaAdminDto, EditarTurmaDto, SalvarTurmaDto } from './dtos/turma-admin.dto';
import { MatriculasService } from './matriculas.service';
import { TurmasAdminService } from './turmas-admin.service';

// Projetos são só do ADMIN (gestor de modalidade cuida do Festival).
@ApiTags('Matrículas (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN)
@Controller('admin/projetos/:slug')
export class AdminMatriculasController {
  constructor(
    private readonly matriculas: MatriculasService,
    private readonly turmas: TurmasAdminService,
  ) {}

  @Get('matriculas')
  @ApiOperation({ summary: 'Matrículas das turmas do projeto, por turma e ordem de chegada' })
  listar(@Param('slug') slug: string): Promise<MatriculaAdmin[]> {
    return this.matriculas.listarDoProjeto(slug);
  }

  @Post('matriculas/:id/cancelar')
  @ApiOperation({ summary: 'Cancela a matrícula com motivo; a vaga passa para a fila e todos recebem e-mail' })
  cancelar(
    @Param('slug') slug: string,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: CancelarMatriculaAdminDto,
  ): Promise<{ protocolo: string; promovidas: number }> {
    return this.matriculas.cancelarPelaOrganizacao(slug, id, dto.motivo);
  }

  @Post('turmas')
  @ApiOperation({ summary: 'Cria uma turma no projeto' })
  criarTurma(@Param('slug') slug: string, @Body() dto: SalvarTurmaDto): Promise<{ id: string }> {
    return this.turmas.criar(slug, dto);
  }

  @Patch('turmas/:id')
  @ApiOperation({
    summary: 'Edita a turma; mais vagas fazem a fila andar, e documentos novos recalculam as matrículas ativas',
  })
  editarTurma(
    @Param('slug') slug: string,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: EditarTurmaDto,
  ): Promise<{ id: string; promovidas: number }> {
    return this.turmas.editar(slug, id, dto);
  }
}
