import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { MatriculaAdmin } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { HistoricoService } from '../historico/historico.service';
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
    private readonly historico: HistoricoService,
  ) {}

  @Get('matriculas')
  @ApiOperation({ summary: 'Matrículas das turmas do projeto, por turma e ordem de chegada' })
  listar(@Param('slug') slug: string): Promise<MatriculaAdmin[]> {
    return this.matriculas.listarDoProjeto(slug);
  }

  @Post('matriculas/:id/cancelar')
  @ApiOperation({ summary: 'Cancela a matrícula com motivo; a vaga passa para a fila e todos recebem e-mail' })
  async cancelar(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('slug') slug: string,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: CancelarMatriculaAdminDto,
  ): Promise<{ protocolo: string; promovidas: number }> {
    const r = await this.matriculas.cancelarPelaOrganizacao(slug, id, dto.motivo);
    await this.historico.registrar(admin, {
      tipo: 'matricula_cancelada',
      alvo: 'matricula',
      alvoId: id,
      descricao:
        `Cancelou a matrícula ${r.protocolo}: ${dto.motivo.trim()}` +
        (r.promovidas ? ` (${r.promovidas} da fila ganharam a vaga)` : ''),
    });
    return r;
  }

  @Post('turmas')
  @ApiOperation({ summary: 'Cria uma turma no projeto' })
  async criarTurma(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('slug') slug: string,
    @Body() dto: SalvarTurmaDto,
  ): Promise<{ id: string }> {
    const t = await this.turmas.criar(slug, dto);
    await this.historico.registrar(admin, {
      tipo: 'turma_criada',
      alvo: 'turma',
      alvoId: t.id,
      descricao: `Criou a turma ${t.nome} (${dto.vagas} vagas) no projeto ${slug}`,
    });
    return { id: t.id };
  }

  @Patch('turmas/:id')
  @ApiOperation({
    summary: 'Edita a turma; mais vagas fazem a fila andar, e documentos novos recalculam as matrículas ativas',
  })
  async editarTurma(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('slug') slug: string,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: EditarTurmaDto,
  ): Promise<{ id: string; promovidas: number }> {
    const t = await this.turmas.editar(slug, id, dto);
    // Vagas e documentos ganham uma linha própria (com antes e depois); o resto vira "turma editada".
    if (t.vagas) {
      await this.historico.registrar(admin, {
        tipo: 'vagas_alteradas',
        alvo: 'turma',
        alvoId: t.id,
        descricao:
          `Vagas da turma ${t.nome}: de ${t.vagas.antes} para ${t.vagas.depois}` +
          (t.promovidas ? ` (${t.promovidas} da fila ganharam a vaga)` : ''),
      });
    }
    if (t.documentos) {
      await this.historico.registrar(admin, {
        tipo: 'documentos_alterados',
        alvo: 'turma',
        alvoId: t.id,
        descricao: `Documentos pedidos na turma ${t.nome}: ${t.documentos.length ? t.documentos.join(', ') : 'nenhum'}`,
      });
    }
    if (!t.vagas && !t.documentos) {
      await this.historico.registrar(admin, {
        tipo: 'turma_editada',
        alvo: 'turma',
        alvoId: t.id,
        descricao: `Editou a turma ${t.nome}`,
      });
    }
    return { id: t.id, promovidas: t.promovidas };
  }
}
