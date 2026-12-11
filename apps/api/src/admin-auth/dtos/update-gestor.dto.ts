import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateGestorDto {
  @ApiPropertyOptional({ example: 'Coordenador Atualizado' })
  @IsOptional()
  @IsString({ message: 'Informe o nome em formato de texto.' })
  @MinLength(3, { message: 'Nome deve ter pelo menos 3 caracteres.' })
  @MaxLength(150, { message: 'Nome deve ter no máximo 150 caracteres.' })
  nome?: string;

  @ApiPropertyOptional({
    example: 'senha123',
    minLength: 8,
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'Informe uma senha em formato de texto.' })
  @MinLength(8, { message: 'A senha deve ter no mínimo 8 caracteres.' })
  @MaxLength(100, { message: 'A senha deve ter no máximo 100 caracteres.' })
  senha?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({ message: 'O campo ativo deve ser verdadeiro ou falso.' })
  ativo?: boolean;
}
