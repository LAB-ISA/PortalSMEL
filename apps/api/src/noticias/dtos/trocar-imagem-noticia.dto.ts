import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class TrocarImagemNoticiaDto {
  @ApiProperty({ example: 'Atletas na areia da Praia de Itaúna', maxLength: 160 })
  @IsString({ message: 'Informe a descrição da foto em formato de texto.' })
  @MinLength(1, { message: 'Descreva a foto (texto alternativo).' })
  @MaxLength(160, { message: 'A descrição da foto deve ter no máximo 160 caracteres.' })
  descricao!: string;
}
