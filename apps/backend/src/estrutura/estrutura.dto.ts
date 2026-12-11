import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import {
  GRUPOS_ESTRUTURA,
  SITUACOES_ITEM_ESTRUTURA,
  type GrupoEstrutura,
  type SituacaoItemEstrutura,
} from '@festival-de-verao/shared-types';

/** Tira espaços sobrando; texto vazio vira null (campo opcional apagado). */
const limpar = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const t = value.trim().replace(/\s+/g, ' ');
  return t === '' ? null : t;
};

export class CriarItemEstruturaDto {
  @ApiProperty({ enum: GRUPOS_ESTRUTURA })
  @IsIn(GRUPOS_ESTRUTURA, { message: 'Escolha o grupo do item.' })
  grupo!: GrupoEstrutura;

  @ApiProperty({ example: 'Toldos 3x3' })
  @Transform(limpar)
  @IsString({ message: 'Informe o nome do item.' })
  @IsNotEmpty({ message: 'Informe o nome do item.' })
  @MaxLength(150, { message: 'O nome pode ter até 150 caracteres.' })
  nome!: string;

  @ApiProperty({ example: 10 })
  @IsInt({ message: 'A quantidade precisa ser um número inteiro.' })
  @Min(0, { message: 'A quantidade não pode ser negativa.' })
  @Max(1_000_000, { message: 'Quantidade alta demais.' })
  quantidade!: number;

  @ApiPropertyOptional({ example: 'unidades' })
  @IsOptional()
  @Transform(limpar)
  @IsString()
  @MaxLength(30, { message: 'A unidade pode ter até 30 caracteres.' })
  unidade?: string | null;

  @ApiPropertyOptional({ enum: SITUACOES_ITEM_ESTRUTURA })
  @IsOptional()
  @IsIn(SITUACOES_ITEM_ESTRUTURA, { message: 'Situação inválida.' })
  situacao?: SituacaoItemEstrutura;

  @ApiPropertyOptional({ example: 'Secretaria de Obras' })
  @IsOptional()
  @Transform(limpar)
  @IsString()
  @MaxLength(150, { message: 'O fornecedor pode ter até 150 caracteres.' })
  fornecedor?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(limpar)
  @IsString()
  @MaxLength(500, { message: 'A observação pode ter até 500 caracteres.' })
  observacao?: string | null;
}

export class EditarItemEstruturaDto {
  @ApiPropertyOptional({ enum: GRUPOS_ESTRUTURA })
  @IsOptional()
  @IsIn(GRUPOS_ESTRUTURA, { message: 'Escolha o grupo do item.' })
  grupo?: GrupoEstrutura;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(limpar)
  @IsString({ message: 'Informe o nome do item.' })
  @IsNotEmpty({ message: 'Informe o nome do item.' })
  @MaxLength(150, { message: 'O nome pode ter até 150 caracteres.' })
  nome?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt({ message: 'A quantidade precisa ser um número inteiro.' })
  @Min(0, { message: 'A quantidade não pode ser negativa.' })
  @Max(1_000_000, { message: 'Quantidade alta demais.' })
  quantidade?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(limpar)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(30, { message: 'A unidade pode ter até 30 caracteres.' })
  unidade?: string | null;

  @ApiPropertyOptional({ enum: SITUACOES_ITEM_ESTRUTURA })
  @IsOptional()
  @IsIn(SITUACOES_ITEM_ESTRUTURA, { message: 'Situação inválida.' })
  situacao?: SituacaoItemEstrutura;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(limpar)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(150, { message: 'O fornecedor pode ter até 150 caracteres.' })
  fornecedor?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(limpar)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(500, { message: 'A observação pode ter até 500 caracteres.' })
  observacao?: string | null;
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;

export class CriarTarefaEstruturaDto {
  @ApiProperty({ example: 'Confirmar a entrega dos toldos' })
  @Transform(limpar)
  @IsString({ message: 'Informe a tarefa.' })
  @IsNotEmpty({ message: 'Informe a tarefa.' })
  @MaxLength(200, { message: 'A tarefa pode ter até 200 caracteres.' })
  titulo!: string;

  @ApiPropertyOptional({ example: 'Carla' })
  @IsOptional()
  @Transform(limpar)
  @IsString()
  @MaxLength(120, { message: 'O responsável pode ter até 120 caracteres.' })
  responsavel?: string | null;

  @ApiPropertyOptional({ example: '2027-01-10' })
  @IsOptional()
  @Transform(limpar)
  @ValidateIf((_, v) => v !== null)
  @Matches(DATA, { message: 'Informe o prazo como data (AAAA-MM-DD).' })
  prazo?: string | null;
}

export class EditarTarefaEstruturaDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(limpar)
  @IsString({ message: 'Informe a tarefa.' })
  @IsNotEmpty({ message: 'Informe a tarefa.' })
  @MaxLength(200, { message: 'A tarefa pode ter até 200 caracteres.' })
  titulo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(limpar)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(120, { message: 'O responsável pode ter até 120 caracteres.' })
  responsavel?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(limpar)
  @ValidateIf((_, v) => v !== null)
  @Matches(DATA, { message: 'Informe o prazo como data (AAAA-MM-DD).' })
  prazo?: string | null;

  @ApiPropertyOptional({ description: 'Marca ou desmarca como feita' })
  @IsOptional()
  @IsBoolean({ message: 'Concluída deve ser verdadeiro ou falso.' })
  concluida?: boolean;
}
