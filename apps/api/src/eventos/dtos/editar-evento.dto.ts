import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

const DIA = /^\d{4}-\d{2}-\d{2}$/;

/** Só os textos e as datas do evento. Slug, aparência e publicação ficam no seed. */
export class EditarEventoDto {
  @ApiPropertyOptional({ example: 'Festival de Verão' })
  @IsOptional()
  @IsString({ message: 'Informe o nome em formato de texto.' })
  @MinLength(2, { message: 'Nome deve ter pelo menos 2 caracteres.' })
  @MaxLength(150, { message: 'Nome deve ter no máximo 150 caracteres.' })
  nome?: string;

  @ApiPropertyOptional({ example: '2027' })
  @IsOptional()
  @IsString({ message: 'Informe a edição em formato de texto.' })
  @MinLength(1, { message: 'Informe a edição.' })
  @MaxLength(20, { message: 'Edição deve ter no máximo 20 caracteres.' })
  edicao?: string;

  @ApiPropertyOptional({ example: 'Um mês de esporte nas praias de Saquarema.' })
  @IsOptional()
  @IsString({ message: 'Informe o resumo em formato de texto.' })
  @MinLength(2, { message: 'Resumo deve ter pelo menos 2 caracteres.' })
  @MaxLength(300, { message: 'Resumo deve ter no máximo 300 caracteres.' })
  resumo?: string;

  @ApiPropertyOptional({ example: '10 a 31 de janeiro' })
  @IsOptional()
  @IsString({ message: 'Informe o período em formato de texto.' })
  @MinLength(2, { message: 'Período deve ter pelo menos 2 caracteres.' })
  @MaxLength(120, { message: 'Período deve ter no máximo 120 caracteres.' })
  periodo?: string;

  @ApiPropertyOptional({ example: 'Praias de Saquarema' })
  @IsOptional()
  @IsString({ message: 'Informe o local em formato de texto.' })
  @MinLength(2, { message: 'Local deve ter pelo menos 2 caracteres.' })
  @MaxLength(200, { message: 'Local deve ter no máximo 200 caracteres.' })
  local?: string;

  @ApiPropertyOptional({ example: '2027-01-10', description: 'AAAA-MM-DD' })
  @IsOptional()
  @Matches(DIA, { message: 'dataInicio deve estar no formato AAAA-MM-DD.' })
  @IsISO8601({ strict: true }, { message: 'dataInicio deve ser uma data válida.' })
  dataInicio?: string;

  @ApiPropertyOptional({ example: '2027-01-31', description: 'AAAA-MM-DD' })
  @IsOptional()
  @Matches(DIA, { message: 'dataFim deve estar no formato AAAA-MM-DD.' })
  @IsISO8601({ strict: true }, { message: 'dataFim deve ser uma data válida.' })
  dataFim?: string;

  @ApiPropertyOptional({ example: 'https://photos.app.goo.gl/abc', nullable: true, description: 'Álbum completo; vazio tira' })
  @IsOptional()
  @ValidateIf((o: EditarEventoDto) => Boolean(o.albumUrl))
  @IsString({ message: 'Informe o link em formato de texto.' })
  @MaxLength(300, { message: 'O link deve ter no máximo 300 caracteres.' })
  @Matches(/^\s*https:\/\/\S+\s*$/, { message: 'Use um link que comece com https://' })
  albumUrl?: string | null;

  @ApiPropertyOptional({ example: '2026-12-20T09:00:00-03:00', nullable: true, description: 'Abertura das inscrições do evento inteiro (ISO 8601); null tira' })
  @IsOptional()
  @ValidateIf((o: EditarEventoDto) => o.inscricoesInicio !== null)
  @IsISO8601({ strict: true }, { message: 'inscricoesInicio deve ser uma data e hora válidas.' })
  inscricoesInicio?: string | null;

  @ApiPropertyOptional({ example: '2027-01-05T23:59:00-03:00', nullable: true, description: 'Fechamento das inscrições do evento inteiro (ISO 8601); null tira' })
  @IsOptional()
  @ValidateIf((o: EditarEventoDto) => o.inscricoesFim !== null)
  @IsISO8601({ strict: true }, { message: 'inscricoesFim deve ser uma data e hora válidas.' })
  inscricoesFim?: string | null;
}
