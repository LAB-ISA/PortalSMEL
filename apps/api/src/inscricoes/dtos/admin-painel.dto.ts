import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InscricaoStatus, PresencaStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class AdminResumoDashboardQueryDto {
  @ApiPropertyOptional({ description: 'Filtrar resumo por slug do evento' })
  @IsOptional()
  @IsString({ message: 'eventoSlug deve estar em formato de texto.' })
  @MaxLength(120)
  eventoSlug?: string;
}

export class AdminListarInscricoesQueryDto {
  @ApiPropertyOptional({ description: 'Filtrar por slug do evento' })
  @IsOptional()
  @IsString({ message: 'eventoSlug deve estar em formato de texto.' })
  @MaxLength(120)
  eventoSlug?: string;

  @ApiPropertyOptional({ enum: InscricaoStatus })
  @IsOptional()
  @IsEnum(InscricaoStatus, { message: 'Status de inscrição inválido.' })
  status?: InscricaoStatus;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean({ message: 'incluirCanceladas deve ser verdadeiro ou falso.' })
  incluirCanceladas?: boolean;
}

export class AdminCancelarInscricaoDto {
  @ApiProperty({ example: 'Desistência solicitada pelo participante.' })
  @IsString({ message: 'Informe o motivo do cancelamento em texto.' })
  @IsNotEmpty({ message: 'Informe o motivo do cancelamento.' })
  @MinLength(5, {
    message: 'O motivo do cancelamento deve ter pelo menos 5 caracteres.',
  })
  @MaxLength(300, {
    message: 'O motivo do cancelamento deve ter no máximo 300 caracteres.',
  })
  motivo!: string;
}

export class AdminAtualizarPresencaDto {
  @ApiProperty({ enum: PresencaStatus, example: PresencaStatus.PRESENTE })
  @IsEnum(PresencaStatus, {
    message: 'Informe PENDENTE, PRESENTE ou FALTOU para a presença.',
  })
  presencaDia!: PresencaStatus;
}

const PERIODOS = ['abertura', '7', '30'] as const;

export class AdminRelatorioEventoQueryDto {
  @ApiPropertyOptional({ enum: PERIODOS })
  @IsOptional()
  @IsIn(PERIODOS, { message: 'Período inválido. Use abertura, 7 ou 30.' })
  periodo?: (typeof PERIODOS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  modalidadeSlug?: string;

  @ApiPropertyOptional({ enum: InscricaoStatus })
  @IsOptional()
  @IsEnum(InscricaoStatus, { message: 'Status de inscrição inválido.' })
  status?: InscricaoStatus;
}
