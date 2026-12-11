import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

/** Só os dados de texto do projeto. Slug, ícone, ativo e turmas ficam no seed. */
export class EditarProjetoDto {
  @ApiPropertyOptional({ example: 'Escolinha de surf' })
  @IsOptional()
  @IsString({ message: 'Informe o nome em formato de texto.' })
  @MinLength(2, { message: 'Nome deve ter pelo menos 2 caracteres.' })
  @MaxLength(150, { message: 'Nome deve ter no máximo 150 caracteres.' })
  nome?: string;

  @ApiPropertyOptional({ example: 'Crianças e jovens de 7 a 17 anos' })
  @IsOptional()
  @IsString({ message: 'Informe o público em formato de texto.' })
  @MinLength(2, { message: 'Público deve ter pelo menos 2 caracteres.' })
  @MaxLength(150, { message: 'Público deve ter no máximo 150 caracteres.' })
  publico?: string;

  @ApiPropertyOptional({ example: 'Aulas de surf para crianças e jovens.' })
  @IsOptional()
  @IsString({ message: 'Informe o resumo em formato de texto.' })
  @MinLength(10, { message: 'Resumo deve ter pelo menos 10 caracteres.' })
  @MaxLength(300, { message: 'Resumo deve ter no máximo 300 caracteres.' })
  resumo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: 'Informe a descrição em formato de texto.' })
  @MinLength(20, { message: 'Descrição deve ter pelo menos 20 caracteres.' })
  descricao?: string;

  @ApiPropertyOptional({ example: 'Professor João' })
  @IsOptional()
  @IsString({ message: 'Informe o responsável em formato de texto.' })
  @MinLength(2, { message: 'Responsável deve ter pelo menos 2 caracteres.' })
  @MaxLength(150, { message: 'Responsável deve ter no máximo 150 caracteres.' })
  responsavel?: string;

  @ApiPropertyOptional({ example: '22999998888', description: 'Só dígitos, com DDD (10 a 13)' })
  @IsOptional()
  @Matches(/^\d{10,13}$/, {
    message: 'O WhatsApp deve ter só dígitos, de 10 a 13 (com DDD).',
  })
  contatoWhatsapp?: string;
}
