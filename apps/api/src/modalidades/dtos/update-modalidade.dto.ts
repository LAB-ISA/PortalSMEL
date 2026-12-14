import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  CORES_ONDA,
  ICONES_CONTEUDO,
  PICTOGRAMAS,
  TIPOS_MODALIDADE,
  type CorOnda,
  type IconeConteudo,
  type IdPictograma,
  type TipoModalidade,
} from '@festival-de-verao/shared-types';

const DIA = /^\d{4}-\d{2}-\d{2}$/;

/** Mesmos campos da criação, menos o evento, mais a aparência (cor, ícone, pictograma). O slug não muda pelo painel. */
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

  @ApiPropertyOptional({
    example: null,
    nullable: true,
    description:
      'UUID de um gestor de modalidade ativo ou null para desvincular (só ADMIN)',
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
    description: 'Substitui a lista de documentos exigidos (na ordem enviada)',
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

  @ApiPropertyOptional({ enum: CORES_ONDA, example: 'turquesa', description: 'Cor da onda no site' })
  // Sem null: a coluna é obrigatória.
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(CORES_ONDA, { message: 'Escolha uma das cores do portal.' })
  cor?: CorOnda;

  @ApiPropertyOptional({ enum: ICONES_CONTEUDO, example: 'ondas', description: 'Ícone de traço, usado sem pictograma' })
  // Sem null: a coluna é obrigatória.
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(ICONES_CONTEUDO, { message: 'Escolha um dos ícones do portal.' })
  icone?: IconeConteudo;

  @ApiPropertyOptional({ enum: PICTOGRAMAS, nullable: true, example: 'surf', description: 'Ícone esportivo; null usa o ícone' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsIn(PICTOGRAMAS, { message: 'Escolha um dos pictogramas do portal.' })
  pictograma?: IdPictograma | null;

  @ApiPropertyOptional({
    example: false,
    description:
      'Confirma a mudança de documentos quando ela pede um documento novo a quem já está inscrito (e avisa por e-mail)',
  })
  @IsOptional()
  @IsBoolean({ message: 'confirmarDocumentos deve ser verdadeiro ou falso.' })
  confirmarDocumentos?: boolean;
}
