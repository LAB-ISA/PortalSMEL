import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { MensagemApi, PessoaAtendimento } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import type { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { BuscarPessoasQuery, ExcluirPessoaDto } from './atendimento.dto';
import { AtendimentoService } from './atendimento.service';

@ApiTags('Atendimento (painel)')
@ApiBearerAuth('admin-jwt')
@Controller('admin/atendimento')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN)
export class AtendimentoController {
  constructor(private readonly atendimento: AtendimentoService) {}

  @Get('pessoas')
  @ApiOperation({ summary: 'Procura contas por nome, CPF ou e-mail (só admin geral)' })
  buscar(@Query() q: BuscarPessoasQuery): Promise<PessoaAtendimento[]> {
    return this.atendimento.buscar(q.busca);
  }

  @Post('pessoas/:id/reenviar-confirmacao')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Manda um link novo de confirmação do e-mail' })
  reenviar(@Param('id', ParseUuidPtPipe) id: string, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<MensagemApi> {
    return this.atendimento.reenviarConfirmacao(id, admin);
  }

  @Post('pessoas/:id/desbloquear')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Tira o bloqueio de login por senha errada' })
  desbloquear(@Param('id', ParseUuidPtPipe) id: string, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<MensagemApi> {
    return this.atendimento.desbloquear(id, admin);
  }

  @Post('pessoas/:id/excluir')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exclui a conta a pedido da pessoa (LGPD), sem a senha dela' })
  excluir(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() _dto: ExcluirPessoaDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<MensagemApi> {
    return this.atendimento.excluir(id, admin);
  }
}
