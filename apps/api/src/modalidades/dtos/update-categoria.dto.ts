import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { GENEROS_CATEGORIA } from '@festival-de-verao/shared-types';
import type { GeneroCategoria } from '@festival-de-verao/shared-types';

export class UpdateCategoriaDto {
  @ApiPropertyOptional({ example: 'Dupla Mista Open' })
  @IsOptional()
  @IsString({ message: 'Informe o nome da categoria em formato de texto.' })
  @MinLength(2, {
    message: 'Nome da categoria deve ter pelo menos 2 caracteres.',
  })
  @MaxLength(150, {
    message: 'Nome da categoria deve ter no máximo 150 caracteres.',
  })
  nome?: string;

  @ApiPropertyOptional({ example: 'Barco de seis remadores', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString({ message: 'Informe a descrição em formato de texto.' })
  @MaxLength(200, { message: 'Descrição deve ter no máximo 200 caracteres.' })
  descricao?: string | null;

  @ApiPropertyOptional({ enum: GENEROS_CATEGORIA, example: 'misto' })
  @IsOptional()
  @IsIn(GENEROS_CATEGORIA, {
    message: `genero deve ser um destes: ${GENEROS_CATEGORIA.join(', ')}.`,
  })
  genero?: GeneroCategoria;

  @ApiPropertyOptional({
    example: 2,
    minimum: 1,
    maximum: 30,
    description: 'Bloqueado se a categoria já possuir inscrições registradas (409 Conflict)',
  })
  @IsOptional()
  @IsInt({ message: 'atletasMin deve ser um número inteiro.' })
  @Min(1, { message: 'atletasMin deve ser pelo menos 1.' })
  @Max(30, { message: 'atletasMin deve ser no máximo 30.' })
  atletasMin?: number;

  @ApiPropertyOptional({
    example: 2,
    minimum: 1,
    maximum: 30,
    description: 'Bloqueado se a categoria já possuir inscrições registradas (409 Conflict)',
  })
  @IsOptional()
  @IsInt({ message: 'atletasMax deve ser um número inteiro.' })
  @Min(1, { message: 'atletasMax deve ser pelo menos 1.' })
  @Max(30, { message: 'atletasMax deve ser no máximo 30.' })
  atletasMax?: number;

  @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 10000 })
  @IsOptional()
  @IsInt({ message: 'limiteVagas deve ser um número inteiro.' })
  @Min(1, { message: 'limiteVagas deve ser pelo menos 1.' })
  @Max(10000, { message: 'limiteVagas deve ser no máximo 10000.' })
  limiteVagas?: number;

  @ApiPropertyOptional({ example: 16, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt({ message: 'idadeMinima deve ser um número inteiro.' })
  @Min(0, { message: 'idadeMinima não pode ser negativa.' })
  @Max(120, { message: 'idadeMinima inválida.' })
  idadeMinima?: number | null;

  @ApiPropertyOptional({ example: null, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt({ message: 'idadeMaxima deve ser um número inteiro.' })
  @Min(0, { message: 'idadeMaxima não pode ser negativa.' })
  @Max(120, { message: 'idadeMaxima inválida.' })
  idadeMaxima?: number | null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({
    message: 'exigeDeclaracaoCategoria deve ser verdadeiro ou falso.',
  })
  exigeDeclaracaoCategoria?: boolean;

  @ApiPropertyOptional({
    example: '2027-01-24T11:00:00.000Z',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsISO8601({}, { message: 'dataHoraInicio deve ser uma data ISO 8601 válida.' })
  dataHoraInicio?: string | null;

  @ApiPropertyOptional({
    example: '2026-12-15T12:00:00.000Z',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsISO8601(
    {},
    { message: 'inscricoesInicio deve ser uma data ISO 8601 válida.' },
  )
  inscricoesInicio?: string | null;

  @ApiPropertyOptional({
    example: '2027-01-20T23:59:59.000Z',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsISO8601({}, { message: 'inscricoesFim deve ser uma data ISO 8601 válida.' })
  inscricoesFim?: string | null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({ message: 'inscricoesAbertas deve ser verdadeiro ou falso.' })
  inscricoesAbertas?: boolean;

  @ApiPropertyOptional({
    example: false,
    description:
      'Confirma a promoção automática da lista de espera ao aumentar limiteVagas',
  })
  @IsOptional()
  @IsBoolean({
    message: 'confirmarPromocaoFila deve ser verdadeiro ou falso.',
  })
  confirmarPromocaoFila?: boolean;
}
