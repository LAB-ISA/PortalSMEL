import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { TIPOS_MODALIDADE, type TipoModalidade } from '@festival-de-verao/shared-types';

const DIA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Modalidade criada pelo painel dentro de um evento que já existe. Slug e aparência
 * (cor, ícone, pictograma) não vêm do painel: o serviço gera o slug e usa a aparência padrão.
 */
export class CreateModalidadeDto {
  @ApiProperty({ description: 'Evento ao qual a modalidade pertence' })
  @IsUUID('all', { message: 'eventoId deve ser um UUID válido.' })
  eventoId!: string;

  @ApiProperty({ example: 'Beach Tennis' })
  @IsString({ message: 'Informe o nome da modalidade em formato de texto.' })
  @IsNotEmpty({ message: 'Nome da modalidade é obrigatório.' })
  @MinLength(2, {
    message: 'Nome da modalidade deve ter pelo menos 2 caracteres.',
  })
  @MaxLength(120, {
    message: 'Nome da modalidade deve ter no máximo 120 caracteres.',
  })
  nome!: string;

  @ApiPropertyOptional({
    example: 'Torneio aberto nas quadras da Praia de Itaúna.',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString({ message: 'Informe a descrição em formato de texto.' })
  @MaxLength(2000, { message: 'Descrição deve ter no máximo 2000 caracteres.' })
  descricao?: string | null;

  @ApiProperty({ example: 'Praia de Itaúna - Arena Principal' })
  @IsString({ message: 'Informe o local em formato de texto.' })
  @IsNotEmpty({ message: 'Local é obrigatório.' })
  @MinLength(2, { message: 'Local deve ter pelo menos 2 caracteres.' })
  @MaxLength(200, { message: 'Local deve ter no máximo 200 caracteres.' })
  local!: string;

  @ApiProperty({ example: '24/01 e 25/01' })
  @IsString({ message: 'Informe o resumo de data em formato de texto.' })
  @IsNotEmpty({ message: 'Resumo de data é obrigatório.' })
  @MinLength(2, { message: 'Resumo de data deve ter pelo menos 2 caracteres.' })
  @MaxLength(120, {
    message: 'Resumo de data deve ter no máximo 120 caracteres.',
  })
  dataResumo!: string;

  @ApiProperty({ example: 'Início às 08:00h' })
  @IsString({ message: 'Informe o resumo de horário em formato de texto.' })
  @IsNotEmpty({ message: 'Resumo de horário é obrigatório.' })
  @MinLength(2, {
    message: 'Resumo de horário deve ter pelo menos 2 caracteres.',
  })
  @MaxLength(120, {
    message: 'Resumo de horário deve ter no máximo 120 caracteres.',
  })
  horarioResumo!: string;

  @ApiPropertyOptional({ example: 'Coordenação de Esportes' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString({ message: 'Informe o nome de contato em formato de texto.' })
  @MaxLength(120, {
    message: 'Nome de contato deve ter no máximo 120 caracteres.',
  })
  contatoNome?: string | null;

  @ApiPropertyOptional({ example: '5522999844441' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString({ message: 'Informe o WhatsApp de contato em formato de texto.' })
  @MaxLength(30, {
    message: 'WhatsApp de contato deve ter no máximo 30 caracteres.',
  })
  contatoWhatsapp?: string | null;

  @ApiPropertyOptional({
    example: null,
    nullable: true,
    description:
      'UUID opcional de um gestor de modalidade ativo (pode ser vinculado depois)',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID('4', { message: 'coordenadorId deve ser um UUID válido.' })
  coordenadorId?: string | null;

  @ApiPropertyOptional({ example: '2027-01-18', nullable: true, description: 'AAAA-MM-DD' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Matches(DIA, { message: 'dataProva deve estar no formato AAAA-MM-DD.' })
  @IsISO8601({ strict: true }, { message: 'dataProva deve ser uma data válida.' })
  dataProva?: string | null;

  @ApiPropertyOptional({
    example: ['rg', 'termo-responsabilidade'],
    description: 'Slugs dos tipos de documento exigidos, na ordem em que aparecem',
  })
  @IsOptional()
  @IsArray({ message: 'documentos deve ser uma lista.' })
  @ArrayMaxSize(20, { message: 'Informe no máximo 20 documentos.' })
  @ArrayUnique({ message: 'Não repita o mesmo documento.' })
  @IsString({ each: true, message: 'Cada documento deve ser o identificador do tipo.' })
  @MaxLength(60, { each: true, message: 'Identificador de documento muito longo.' })
  documentos?: string[];

  @ApiPropertyOptional({
    enum: TIPOS_MODALIDADE,
    example: 'aulao',
    description: 'Competição (padrão) ou aulão. O site filtra os aulões num botão próprio.',
  })
  @IsOptional()
  @IsIn(TIPOS_MODALIDADE, { message: 'Tipo deve ser competição ou aulão.' })
  tipo?: TipoModalidade;
}
