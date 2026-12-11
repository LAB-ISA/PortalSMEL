import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  AutorizacaoResumo,
  ConviteResumo,
  MensagemApi,
} from '@festival-de-verao/shared-types';
import { IsIn, IsOptional } from 'class-validator';
import { memoryStorage } from 'multer';
import { MAX_UPLOAD_BYTES } from '../common/constants/upload.constants';
import type { ArquivoRecebido } from '../documentos-pessoa/documentos-pessoa.service';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { CreateUserDto } from '../users/dtos/create-user.dto';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import { AutorizarDto } from './dtos/autorizar.dto';
import { EntrarPeloConviteDto } from './dtos/criar-inscricao.dto';
import { CAMISETAS } from './dtos/integrante.dto';
import { ConvitesService } from './convites.service';

/** Cadastro pelo convite: os dados da conta e, opcionalmente, a camiseta. */
class CadastroPeloConviteDto extends CreateUserDto {
  @IsOptional()
  @IsIn(CAMISETAS, { message: 'Tamanho de camiseta inválido.' })
  camiseta?: (typeof CAMISETAS)[number];
}

const PREFIXO_ARQUIVO = 'arquivo_';

@ApiTags('Convites e autorizações')
@Controller()
export class ConvitesController {
  constructor(private readonly service: ConvitesService) {}

  @Get('convites/:token')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Resumo da equipe do link de convite (público)' })
  resumoConvite(@Param('token') token: string): Promise<ConviteResumo> {
    return this.service.resumoConvite(token);
  }

  @Post('convites/:token/entrar')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('user-jwt')
  @UseGuards(UserJwtGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  entrar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('token') token: string,
    @Body() dto: EntrarPeloConviteDto,
  ): Promise<{ inscricaoId: string }> {
    return this.service.entrar(user.id, token, dto.camiseta);
  }

  @Post('convites/:token/cadastro')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Cria a conta pelo convite e já entra na equipe' })
  cadastro(
    @Param('token') token: string,
    @Body() dto: CadastroPeloConviteDto,
  ): Promise<MensagemApi> {
    const { camiseta, ...conta } = dto;
    return this.service.cadastrarEEntrar(token, conta, camiseta);
  }

  @Get('autorizacoes/:token')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  resumoAutorizacao(@Param('token') token: string): Promise<AutorizacaoResumo> {
    return this.service.resumoAutorizacao(token);
  }

  @Post('autorizacoes/:token')
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(
    AnyFilesInterceptor({ storage: memoryStorage(), limits: { files: 6, fileSize: MAX_UPLOAD_BYTES } }),
  )
  async autorizar(
    @Param('token') token: string,
    @Body() dto: AutorizarDto,
    @UploadedFiles() arquivos: (ArquivoRecebido & { fieldname: string })[] = [],
  ): Promise<MensagemApi> {
    // Cada arquivo vem no campo "arquivo_<slug do tipo>".
    const porTipo: Record<string, ArquivoRecebido> = {};
    for (const a of arquivos) {
      if (!a.fieldname.startsWith(PREFIXO_ARQUIVO)) throw new BadRequestException('Arquivo inesperado.');
      if (a.buffer?.length) porTipo[a.fieldname.slice(PREFIXO_ARQUIVO.length)] = a;
    }
    return this.service.autorizar(token, dto, porTipo);
  }
}
