import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AlteracaoPlacar, ChaveamentoAdmin, ResumoChaveamento } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { LIMITE_CONTROLE } from '../common/constants/limite-controle';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import type { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import {
  AgendaPartidaDto,
  AtualizarParticipanteChaveDto,
  ListarChaveamentosQueryDto,
  NovoParticipanteChaveDto,
  PlacarDto,
  SortearChaveamentoDto,
  SubstituirParticipanteDto,
  VersaoPlacarQueryDto,
  AcaoPartidaDto,
  RegrasSetsDto,
  RegrasProvaDto,
  SalvarBateriaDto,
} from './chaveamentos.dto';
import { ChaveamentosService } from './chaveamentos.service';

// O gestor só vê e mexe no chaveamento das modalidades que coordena (checado no serviço).
@ApiTags('Chaveamento (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Throttle(LIMITE_CONTROLE)
@Controller('admin')
export class ChaveamentosController {
  constructor(private readonly chaveamentos: ChaveamentosService) {}

  @Get('chaveamentos')
  @ApiOperation({ summary: 'Situação do chaveamento de cada categoria do evento' })
  listar(@Query() q: ListarChaveamentosQueryDto, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<ResumoChaveamento[]> {
    return this.chaveamentos.listar(q.evento, admin);
  }

  @Get('categorias/:id/chaveamento')
  @ApiOperation({ summary: 'Chaveamento da categoria, com a lista em dia com o check-in' })
  obter(@Param('id', ParseUuidPtPipe) id: string, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.obter(id, admin);
  }

  @Post('categorias/:id/chaveamento/sorteio')
  @ApiOperation({ summary: 'Faz (ou refaz, antes do primeiro placar) o sorteio' })
  sortear(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: SortearChaveamentoDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.sortear(id, dto, admin);
  }

  @Put('categorias/:id/chaveamento/regras')
  @ApiOperation({ summary: 'Define se as partidas são em sets ou por pontos corridos (antes do primeiro placar)' })
  salvarRegras(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: RegrasSetsDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.salvarRegras(id, dto, admin);
  }

  @Post('categorias/:id/chaveamento/prova')
  @ApiOperation({ summary: 'Sorteia as baterias de uma prova por tempo ou com notas (antes do primeiro resultado)' })
  montarProva(@Param('id', ParseUuidPtPipe) id: string, @Body() dto: RegrasProvaDto, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.montarProva(id, dto, admin);
  }

  @Put('categorias/:id/chaveamento/prova/baterias/:bateria')
  @ApiOperation({ summary: 'Salva ou finaliza o resultado de uma bateria' })
  salvarBateria(
    @Param('id', ParseUuidPtPipe) id: string,
    @Param('bateria') bateria: string,
    @Body() dto: SalvarBateriaDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.salvarBateria(id, bateria, dto, admin);
  }

  @Post('categorias/:id/chaveamento/participantes')
  @ApiOperation({ summary: 'Cadastra um participante à mão (depois do sorteio, vai para a lista de espera)' })
  adicionar(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: NovoParticipanteChaveDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.adicionar(id, dto, admin);
  }

  @Patch('chaveamento/participantes/:id')
  @ApiOperation({ summary: 'Marca cabeça de chave, inclui no sorteio ou manda para a lista de espera' })
  atualizarParticipante(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: AtualizarParticipanteChaveDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.atualizarParticipante(id, dto, admin);
  }

  @Delete('chaveamento/participantes/:id')
  @ApiOperation({ summary: 'Apaga um participante cadastrado à mão que não está na chave' })
  remover(@Param('id', ParseUuidPtPipe) id: string, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.remover(id, admin);
  }

  @Put('categorias/:id/chaveamento/placares/:partida')
  @ApiOperation({ summary: 'Lança ou corrige o placar de uma partida (o primeiro placar trava a chave)' })
  salvarPlacar(
    @Param('id', ParseUuidPtPipe) id: string,
    @Param('partida') partida: string,
    @Body() dto: PlacarDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.salvarPlacar(id, partida, dto, admin, dto.versao, dto.operacaoId);
  }

  @Delete('categorias/:id/chaveamento/placares/:partida')
  @ApiOperation({ summary: 'Apaga o placar de uma partida' })
  apagarPlacar(
    @Param('id', ParseUuidPtPipe) id: string,
    @Param('partida') partida: string,
    @Query() q: VersaoPlacarQueryDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.salvarPlacar(id, partida, null, admin, q.versao);
  }

  @Post('categorias/:id/chaveamento/partidas/:partida/acoes')
  @ApiOperation({ summary: 'Controle da partida: iniciar, pausar, retomar, finalizar, assumir e correção' })
  acaoPartida(
    @Param('id', ParseUuidPtPipe) id: string,
    @Param('partida') partida: string,
    @Body() dto: AcaoPartidaDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.acaoPartida(id, partida, dto, admin);
  }

  @Post('categorias/:id/chaveamento/partidas/:partida/sinal')
  @ApiOperation({ summary: 'Sinal de que o aparelho do responsável continua com a partida aberta' })
  sinal(
    @Param('id', ParseUuidPtPipe) id: string,
    @Param('partida') partida: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<{ responsavel: boolean }> {
    return this.chaveamentos.sinal(id, partida, admin);
  }

  @Get('categorias/:id/chaveamento/historico')
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
  @ApiOperation({ summary: 'Histórico do placar da categoria: quem lançou, corrigiu ou apagou, quando, valor antes e depois' })
  historicoPlacar(@Param('id', ParseUuidPtPipe) id: string, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<AlteracaoPlacar[]> {
    return this.chaveamentos.historicoPlacar(id, admin);
  }

  @Put('categorias/:id/chaveamento/agenda/:partida')
  @ApiOperation({ summary: 'Define a hora e o lugar de uma partida (vazio tira); aparecem na "Minha chave" e no placar ao vivo' })
  salvarAgenda(
    @Param('id', ParseUuidPtPipe) id: string,
    @Param('partida') partida: string,
    @Body() dto: AgendaPartidaDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.salvarAgenda(id, partida, dto, admin);
  }

  @Post('categorias/:id/chaveamento/substituicao')
  @ApiOperation({ summary: 'Troca um desistente por alguém da lista de espera, antes da primeira partida dele' })
  substituir(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: SubstituirParticipanteDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ChaveamentoAdmin> {
    return this.chaveamentos.substituir(id, dto, admin);
  }
}
