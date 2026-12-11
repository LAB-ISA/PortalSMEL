import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Equals, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CAMISETAS } from './integrante.dto';

// Chega por multipart: os "aceites" vêm como texto.
const verdadeiro = ({ value }: { value: unknown }) => value === true || value === 'true' || value === 'sim';

export const PARENTESCOS = ['Mãe', 'Pai', 'Responsável legal'] as const;

/** Autorização do responsável legal de um menor, pelo link recebido por e-mail (sem conta). */
export class AutorizarDto {
  @ApiProperty()
  @IsString()
  @MinLength(3, { message: 'Informe seu nome completo.' })
  @MaxLength(150, { message: 'Nome muito longo.' })
  nome!: string;

  @ApiProperty()
  @IsString({ message: 'Informe seu CPF.' })
  @MaxLength(14, { message: 'CPF inválido.' })
  cpf!: string;

  @ApiProperty({ enum: PARENTESCOS })
  @IsIn(PARENTESCOS, { message: 'Escolha o parentesco.' })
  parentesco!: (typeof PARENTESCOS)[number];

  @ApiPropertyOptional({ enum: CAMISETAS })
  @IsOptional()
  @IsIn(CAMISETAS, { message: 'Tamanho de camiseta inválido.' })
  camiseta?: (typeof CAMISETAS)[number];

  @ApiProperty()
  @Transform(verdadeiro)
  @Equals(true, { message: 'Marque todas as declarações para autorizar.' })
  aceiteParticipacao!: boolean;

  @ApiProperty()
  @Transform(verdadeiro)
  @Equals(true, { message: 'Marque todas as declarações para autorizar.' })
  aceiteRegulamento!: boolean;

  @ApiProperty()
  @Transform(verdadeiro)
  @Equals(true, { message: 'Marque todas as declarações para autorizar.' })
  aceiteCondicao!: boolean;

  @ApiProperty()
  @Transform(verdadeiro)
  @Equals(true, { message: 'Marque todas as declarações para autorizar.' })
  aceiteAtendimento!: boolean;
}
