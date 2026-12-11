import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class SalvarNoticiaDto {
  @ApiProperty({ example: 'Festival abre inscrições' })
  @IsString({ message: 'Informe o título em formato de texto.' })
  @MinLength(5, { message: 'O título deve ter pelo menos 5 caracteres.' })
  @MaxLength(200, { message: 'O título deve ter no máximo 200 caracteres.' })
  titulo!: string;

  @ApiProperty({ example: '2026-11-20', description: 'AAAA-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Informe a data no formato AAAA-MM-DD.' })
  data!: string;

  @ApiProperty()
  @IsString({ message: 'Informe o resumo em formato de texto.' })
  @MinLength(10, { message: 'O resumo deve ter pelo menos 10 caracteres.' })
  @MaxLength(300, { message: 'O resumo deve ter no máximo 300 caracteres.' })
  resumo!: string;

  @ApiProperty({ description: 'Texto puro; um parágrafo por bloco separado por linha em branco.' })
  @IsString({ message: 'Informe o texto da notícia em formato de texto.' })
  @MinLength(20, { message: 'O texto da notícia deve ter pelo menos 20 caracteres.' })
  @MaxLength(20000, { message: 'O texto da notícia deve ter no máximo 20000 caracteres.' })
  corpo!: string;

  @ApiPropertyOptional({ nullable: true, description: 'Evento ligado à notícia' })
  @IsOptional()
  @IsUUID('all', { message: 'Evento inválido.' })
  eventoId?: string | null;

  @ApiProperty()
  @IsBoolean({ message: 'Informe se a notícia está publicada (verdadeiro ou falso).' })
  publicada!: boolean;
}

export class EditarNoticiaDto extends PartialType(SalvarNoticiaDto) {}
