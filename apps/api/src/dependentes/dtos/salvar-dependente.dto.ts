import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Genero } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CriarDependenteDto {
  @ApiProperty({ example: 'Theo Costa' })
  @IsString({ message: 'Informe o nome em formato de texto.' })
  @MinLength(3, { message: 'Nome completo deve ter pelo menos 3 caracteres.' })
  @MaxLength(150, { message: 'Nome completo deve ter no máximo 150 caracteres.' })
  nomeCompleto!: string;

  @ApiProperty({ example: '390.533.447-05' })
  @IsString({ message: 'Informe o CPF em formato de texto.' })
  @MaxLength(14, { message: 'CPF deve ter no máximo 14 caracteres.' })
  cpf!: string;

  @ApiProperty({ example: '2016-05-20' })
  @IsDateString({}, { message: 'Informe uma data de nascimento válida (AAAA-MM-DD).' })
  dataNascimento!: string;

  @ApiPropertyOptional({ enum: Genero })
  @IsOptional()
  @IsEnum(Genero, { message: 'Gênero inválido.' })
  genero?: Genero;
}

export class AtualizarDependenteDto extends PartialType(CriarDependenteDto) {}
