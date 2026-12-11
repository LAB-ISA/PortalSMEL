import { ApiPropertyOptional } from '@nestjs/swagger';
import { Genero } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/** Campos que a própria pessoa pode mudar. E-mail, CPF e nascimento ficam de fora. */
export class AtualizarPerfilDto {
  @ApiPropertyOptional({ example: 'Marina Costa' })
  @IsOptional()
  @IsString({ message: 'Informe o nome em formato de texto.' })
  @MinLength(3, { message: 'Nome completo deve ter pelo menos 3 caracteres.' })
  @MaxLength(150, { message: 'Nome completo deve ter no máximo 150 caracteres.' })
  nomeCompleto?: string;

  @ApiPropertyOptional({ example: '(22) 99876-5432' })
  @IsOptional()
  @IsString({ message: 'Informe o telefone em formato de texto.' })
  @MaxLength(20, { message: 'Telefone deve ter no máximo 20 caracteres.' })
  telefone?: string;

  @ApiPropertyOptional({ example: 'Saquarema' })
  @IsOptional()
  @IsString({ message: 'Informe a cidade em formato de texto.' })
  @MinLength(2, { message: 'Informe sua cidade.' })
  @MaxLength(120, { message: 'Cidade deve ter no máximo 120 caracteres.' })
  cidade?: string;

  @ApiPropertyOptional({ example: 'Bacaxá', nullable: true, description: 'Opcional; vazio apaga' })
  @IsOptional()
  @IsString({ message: 'Informe o bairro em formato de texto.' })
  @MaxLength(120, { message: 'Bairro deve ter no máximo 120 caracteres.' })
  bairro?: string | null;

  @ApiPropertyOptional({ enum: Genero })
  @IsOptional()
  @IsEnum(Genero, { message: 'Gênero inválido.' })
  genero?: Genero;
}
