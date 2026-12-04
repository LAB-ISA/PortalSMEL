import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class UpdateModalidadeDto {
  @ApiPropertyOptional({ example: 'Beach Tennis' })
  @IsOptional()
  @IsString({ message: 'Informe o nome da modalidade em formato de texto.' })
  @MinLength(2, {
    message: 'Nome da modalidade deve ter pelo menos 2 caracteres.',
  })
  @MaxLength(120, {
    message: 'Nome da modalidade deve ter no máximo 120 caracteres.',
  })
  nome?: string;

  @ApiPropertyOptional({ example: 'beach-tennis' })
  @IsOptional()
  @IsString({ message: 'Informe o slug em formato de texto.' })
  @MaxLength(120, { message: 'Slug deve ter no máximo 120 caracteres.' })
  @Matches(SLUG_REGEX, {
    message: 'Slug deve conter apenas letras minúsculas, números e hífens.',
  })
  slug?: string;

  @ApiPropertyOptional({
    example: 'Descrição atualizada da modalidade.',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString({ message: 'Informe a descrição em formato de texto.' })
  @MaxLength(2000, { message: 'Descrição deve ter no máximo 2000 caracteres.' })
  descricao?: string | null;

  @ApiPropertyOptional({ example: 'Praia de Itaúna - Arena Principal' })
  @IsOptional()
  @IsString({ message: 'Informe o local em formato de texto.' })
  @MinLength(2, { message: 'Local deve ter pelo menos 2 caracteres.' })
  @MaxLength(200, { message: 'Local deve ter no máximo 200 caracteres.' })
  local?: string;

  @ApiPropertyOptional({ example: '24/01 e 25/01' })
  @IsOptional()
  @IsString({ message: 'Informe o resumo de data em formato de texto.' })
  @MinLength(2, { message: 'Resumo de data deve ter pelo menos 2 caracteres.' })
  @MaxLength(120, {
    message: 'Resumo de data deve ter no máximo 120 caracteres.',
  })
  dataResumo?: string;

  @ApiPropertyOptional({ example: 'Início às 08:00h' })
  @IsOptional()
  @IsString({ message: 'Informe o resumo de horário em formato de texto.' })
  @MinLength(2, {
    message: 'Resumo de horário deve ter pelo menos 2 caracteres.',
  })
  @MaxLength(120, {
    message: 'Resumo de horário deve ter no máximo 120 caracteres.',
  })
  horarioResumo?: string;

  @ApiPropertyOptional({ example: 'Coordenação de Esportes', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString({ message: 'Informe o nome de contato em formato de texto.' })
  @MaxLength(120, {
    message: 'Nome de contato deve ter no máximo 120 caracteres.',
  })
  contatoNome?: string | null;

  @ApiPropertyOptional({ example: '5522999844441', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString({ message: 'Informe o WhatsApp de contato em formato de texto.' })
  @MaxLength(30, {
    message: 'WhatsApp de contato deve ter no máximo 30 caracteres.',
  })
  contatoWhatsapp?: string | null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({ message: 'O campo ativa deve ser verdadeiro ou falso.' })
  ativa?: boolean;

  @ApiPropertyOptional({
    example: null,
    nullable: true,
    description:
      'UUID de um gestor de modalidade ativo ou null para desvincular',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID('4', { message: 'coordenadorId deve ser um UUID válido.' })
  coordenadorId?: string | null;
}
