import { ApiPropertyOptional } from '@nestjs/swagger';
import { InscricaoStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class AdminListarInscricoesQueryDto {
  @ApiPropertyOptional({ description: 'Filtrar por UUID da modalidade' })
  @IsOptional()
  @IsUUID('4', { message: 'modalidadeId deve ser um UUID válido.' })
  modalidadeId?: string;

  @ApiPropertyOptional({ description: 'Filtrar por UUID da categoria' })
  @IsOptional()
  @IsUUID('4', { message: 'categoriaId deve ser um UUID válido.' })
  categoriaId?: string;

  @ApiPropertyOptional({
    enum: InscricaoStatus,
    description: 'Filtrar por status da inscrição',
  })
  @IsOptional()
  @IsEnum(InscricaoStatus, { message: 'Status de inscrição inválido.' })
  status?: InscricaoStatus;

  @ApiPropertyOptional({
    description: 'Busca por protocolo, CPF, nome de atleta ou nome da equipe',
  })
  @IsOptional()
  @IsString({ message: 'O termo de busca deve estar em formato de texto.' })
  @MaxLength(120, {
    message: 'O termo de busca deve ter no máximo 120 caracteres.',
  })
  busca?: string;

  @ApiPropertyOptional({
    example: false,
    description: 'Se true, inclui inscrições CANCELADA (ocultas por padrão)',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean({
    message: 'incluirCanceladas deve ser verdadeiro ou falso.',
  })
  incluirCanceladas?: boolean;
}
