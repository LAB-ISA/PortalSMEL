import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';

export class CreateTipoDocumentoDto {
  @ApiProperty({ example: 'Carteira da federação' })
  @IsString({ message: 'Informe o nome do documento.' })
  @MaxLength(120, { message: 'O nome pode ter até 120 caracteres.' })
  nome!: string;

  @ApiPropertyOptional({ example: 'Carteira da federação estadual, dentro da validade.', nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString({ message: 'A descrição deve ser um texto.' })
  @MaxLength(500, { message: 'A descrição pode ter até 500 caracteres.' })
  descricao?: string | null;

  @ApiProperty({
    example: true,
    description: 'true: fica no perfil e vale para todas as inscrições (ex.: RG). false: um por inscrição (ex.: termo assinado).',
  })
  @IsBoolean({ message: 'Diga se o documento vale para todas as inscrições.' })
  reaproveitavel!: boolean;
}

/** O slug e o "vale para todas as inscrições" não mudam depois de criado (os documentos já enviados dependem deles). */
export class UpdateTipoDocumentoDto {
  @ApiPropertyOptional({ example: 'Carteira da federação' })
  @IsOptional()
  @IsString({ message: 'Informe o nome do documento.' })
  @MaxLength(120, { message: 'O nome pode ter até 120 caracteres.' })
  nome?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString({ message: 'A descrição deve ser um texto.' })
  @MaxLength(500, { message: 'A descrição pode ter até 500 caracteres.' })
  descricao?: string | null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({ message: 'ativo deve ser verdadeiro ou falso.' })
  ativo?: boolean;
}
