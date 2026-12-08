import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CAMISETAS, IntegranteNovoDto } from './integrante.dto';

export class CriarInscricaoDto {
  @ApiProperty()
  @IsUUID('4', { message: 'Categoria inválida.' })
  categoriaId!: string;

  @ApiProperty({ description: 'O responsável também compete (senão só administra a inscrição)' })
  @IsBoolean({ message: 'Diga se você vai competir.' })
  responsavelCompete!: boolean;

  @ApiPropertyOptional({ example: 'Remadoras da Vila' })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'O nome da equipe deve ter pelo menos 2 letras.' })
  @MaxLength(150, { message: 'O nome da equipe deve ter no máximo 150 caracteres.' })
  nomeEquipe?: string;

  @ApiPropertyOptional({ enum: CAMISETAS, description: 'Camiseta do responsável, quando compete' })
  @IsOptional()
  @IsIn(CAMISETAS, { message: 'Tamanho de camiseta inválido.' })
  camiseta?: (typeof CAMISETAS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150, { message: 'O nome do contato de emergência deve ter no máximo 150 caracteres.' })
  emergenciaNome?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20, { message: 'Telefone de emergência inválido.' })
  emergenciaTelefone?: string;

  @ApiProperty()
  @Equals(true, { message: 'Aceite o regulamento da modalidade.' })
  aceiteRegulamento!: boolean;

  @ApiProperty()
  @Equals(true, { message: 'Aceite o termo de responsabilidade.' })
  aceiteTermo!: boolean;

  @ApiProperty()
  @IsBoolean()
  aceiteImagem!: boolean;

  @ApiProperty({ type: [IntegranteNovoDto] })
  @IsArray()
  @ArrayMaxSize(30, { message: 'Atletas demais.' })
  @ValidateNested({ each: true })
  @Type(() => IntegranteNovoDto)
  integrantes!: IntegranteNovoDto[];
}

export class EntrarPeloConviteDto {
  @ApiPropertyOptional({ enum: CAMISETAS })
  @IsOptional()
  @IsIn(CAMISETAS, { message: 'Tamanho de camiseta inválido.' })
  camiseta?: (typeof CAMISETAS)[number];
}
