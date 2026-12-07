import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

// A forma vem daqui; as regras (times repetidos, placar, pênaltis...) vêm do
// validarResultado compartilhado com o front, no serviço.

export class ColocacaoDto {
  @IsInt({ message: 'A posição precisa ser um número inteiro.' })
  @Min(1, { message: 'A posição começa em 1.' })
  posicao!: number;

  @IsString({ message: 'Informe o nome do colocado em formato de texto.' })
  @MaxLength(150, { message: 'O nome do colocado deve ter no máximo 150 caracteres.' })
  nome!: string;
}

export class PenaltisDto {
  @IsInt({ message: 'Os pênaltis precisam ser números inteiros.' })
  mandante!: number;

  @IsInt({ message: 'Os pênaltis precisam ser números inteiros.' })
  visitante!: number;
}

export class JogoDto {
  @IsString({ message: 'Informe o id do jogo.' })
  @MaxLength(60, { message: 'O id do jogo deve ter no máximo 60 caracteres.' })
  id!: string;

  @IsInt({ message: 'A rodada precisa ser um número inteiro.' })
  rodada!: number;

  @IsString({ message: 'Informe a data do jogo.' })
  @MaxLength(10, { message: 'Informe a data no formato AAAA-MM-DD.' })
  dataISO!: string;

  @IsString({ message: 'Informe o horário do jogo.' })
  @MaxLength(30, { message: 'O horário deve ter no máximo 30 caracteres.' })
  horario!: string;

  @IsString({ message: 'Informe o local do jogo.' })
  @MaxLength(200, { message: 'O local deve ter no máximo 200 caracteres.' })
  local!: string;

  @IsString({ message: 'Informe o mandante.' })
  @MaxLength(150, { message: 'O nome do mandante deve ter no máximo 150 caracteres.' })
  mandante!: string;

  @IsString({ message: 'Informe o visitante.' })
  @MaxLength(150, { message: 'O nome do visitante deve ter no máximo 150 caracteres.' })
  visitante!: string;

  @IsOptional()
  @IsInt({ message: 'Os gols precisam ser números inteiros.' })
  golsMandante!: number | null;

  @IsOptional()
  @IsInt({ message: 'Os gols precisam ser números inteiros.' })
  golsVisitante!: number | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => PenaltisDto)
  penaltis!: PenaltisDto | null;
}

export class GrupoDto {
  @IsString({ message: 'Informe o nome do grupo.' })
  @MaxLength(60, { message: 'O nome do grupo deve ter no máximo 60 caracteres.' })
  nome!: string;

  @IsArray({ message: 'Informe as equipes do grupo em uma lista.' })
  @ArrayMaxSize(64, { message: 'Um grupo pode ter no máximo 64 equipes.' })
  @IsString({ each: true, message: 'Cada equipe precisa ser um texto.' })
  equipes!: string[];

  @IsInt({ message: 'O número de classificados precisa ser inteiro.' })
  classificados!: number;

  @IsArray({ message: 'Informe os jogos do grupo em uma lista.' })
  @ArrayMaxSize(500, { message: 'Um grupo pode ter no máximo 500 jogos.' })
  @ValidateNested({ each: true })
  @Type(() => JogoDto)
  jogos!: JogoDto[];
}

export class FaseMataMataDto {
  @IsString({ message: 'Informe o nome da fase.' })
  @MaxLength(60, { message: 'O nome da fase deve ter no máximo 60 caracteres.' })
  nome!: string;

  @IsArray({ message: 'Informe os jogos da fase em uma lista.' })
  @ArrayMaxSize(64, { message: 'Uma fase pode ter no máximo 64 jogos.' })
  @ValidateNested({ each: true })
  @Type(() => JogoDto)
  jogos!: JogoDto[];
}

export class SalvarResultadoDto {
  @ApiProperty({ type: [ColocacaoDto] })
  @IsArray({ message: 'Informe a classificação em uma lista.' })
  @ArrayMaxSize(200, { message: 'A classificação pode ter no máximo 200 colocados.' })
  @ValidateNested({ each: true })
  @Type(() => ColocacaoDto)
  classificacao!: ColocacaoDto[];

  @ApiPropertyOptional({ type: [GrupoDto], nullable: true })
  @IsOptional()
  @IsArray({ message: 'Informe os grupos em uma lista.' })
  @ArrayMaxSize(32, { message: 'São no máximo 32 grupos.' })
  @ValidateNested({ each: true })
  @Type(() => GrupoDto)
  grupos?: GrupoDto[] | null;

  @ApiPropertyOptional({ type: [FaseMataMataDto], nullable: true })
  @IsOptional()
  @IsArray({ message: 'Informe as fases do mata-mata em uma lista.' })
  @ArrayMaxSize(10, { message: 'São no máximo 10 fases de mata-mata.' })
  @ValidateNested({ each: true })
  @Type(() => FaseMataMataDto)
  mataMata?: FaseMataMataDto[] | null;

  @ApiProperty()
  @IsBoolean({ message: 'Informe se o resultado está publicado (verdadeiro ou falso).' })
  publicado!: boolean;
}
