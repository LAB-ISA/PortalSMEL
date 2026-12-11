import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const DIAS_SEMANA = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'] as const;

export class SalvarTurmaDto {
  @ApiProperty({ example: 'Sub-12 manhã' })
  @IsString({ message: 'Informe o nome da turma em formato de texto.' })
  @MinLength(2, { message: 'O nome da turma deve ter pelo menos 2 caracteres.' })
  @MaxLength(120, { message: 'O nome da turma deve ter no máximo 120 caracteres.' })
  nome!: string;

  @ApiProperty({ example: ['terça', 'quinta'], enum: DIAS_SEMANA, isArray: true })
  @IsArray({ message: 'Informe os dias da semana em lista.' })
  @ArrayMinSize(1, { message: 'Escolha pelo menos um dia da semana.' })
  @ArrayMaxSize(7, { message: 'Uma semana tem no máximo 7 dias.' })
  @IsIn(DIAS_SEMANA, { each: true, message: 'Dia da semana inválido.' })
  diasSemana!: string[];

  @ApiProperty({ example: '8h às 9h30' })
  @IsString({ message: 'Informe o horário em formato de texto.' })
  @MinLength(2, { message: 'Informe o horário da turma.' })
  @MaxLength(60, { message: 'O horário deve ter no máximo 60 caracteres.' })
  horario!: string;

  @ApiProperty({ example: 'Ginásio de Bacaxá' })
  @IsString({ message: 'Informe o local em formato de texto.' })
  @MinLength(2, { message: 'Informe o local da turma.' })
  @MaxLength(200, { message: 'O local deve ter no máximo 200 caracteres.' })
  local!: string;

  @ApiProperty({ example: '8 a 12 anos', description: 'Texto mostrado no site' })
  @IsString({ message: 'Informe a faixa etária em formato de texto.' })
  @MinLength(2, { message: 'Informe a faixa etária da turma.' })
  @MaxLength(60, { message: 'A faixa etária deve ter no máximo 60 caracteres.' })
  faixaEtaria!: string;

  @ApiPropertyOptional({ nullable: true, example: 8, description: 'Idade mínima conferida na matrícula' })
  @IsOptional()
  @IsInt({ message: 'A idade mínima deve ser um número inteiro.' })
  @Min(0, { message: 'A idade mínima não pode ser negativa.' })
  @Max(120, { message: 'Idade mínima inválida.' })
  idadeMinima?: number | null;

  @ApiPropertyOptional({ nullable: true, example: 12, description: 'Idade máxima conferida na matrícula' })
  @IsOptional()
  @IsInt({ message: 'A idade máxima deve ser um número inteiro.' })
  @Min(0, { message: 'A idade máxima não pode ser negativa.' })
  @Max(120, { message: 'Idade máxima inválida.' })
  idadeMaxima?: number | null;

  @ApiProperty({ example: 20 })
  @IsInt({ message: 'As vagas devem ser um número inteiro.' })
  @Min(1, { message: 'A turma precisa de pelo menos 1 vaga.' })
  @Max(1000, { message: 'Vagas demais para uma turma.' })
  vagas!: number;

  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Diga se as matrículas estão abertas (sim ou não).' })
  matriculasAbertas!: boolean;

  @ApiProperty({ example: ['documento-com-foto'], description: 'Slugs dos tipos de documento pedidos, na ordem' })
  @IsArray({ message: 'Informe os documentos em lista.' })
  @ArrayMaxSize(20, { message: 'Documentos demais.' })
  @IsString({ each: true, message: 'Documento inválido.' })
  documentos!: string[];
}

/** Na edição, manda só o que mudou. */
export class EditarTurmaDto extends PartialType(SalvarTurmaDto) {}

export class CancelarMatriculaAdminDto {
  @ApiProperty({ example: 'Aluno mudou de cidade, pedido feito pela mãe por telefone.' })
  @IsString({ message: 'Informe o motivo em formato de texto.' })
  @MinLength(5, { message: 'Informe o motivo do cancelamento com pelo menos 5 caracteres.' })
  @MaxLength(300, { message: 'O motivo do cancelamento deve ter no máximo 300 caracteres.' })
  motivo!: string;
}
