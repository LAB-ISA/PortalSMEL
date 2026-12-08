import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export const CAMISETAS = ['PP', 'P', 'M', 'G', 'GG', 'XG'] as const;

/**
 * Atleta que o responsável põe na inscrição sem precisar de conta: um dependente dele ou um menor de idade (que o
 * responsável legal autoriza por link). Adultos entram pelo link de convite da equipe.
 */
export class IntegranteNovoDto {
  @ApiProperty({ enum: ['dependente', 'menor'] })
  @IsIn(['dependente', 'menor'], { message: 'Tipo de atleta inválido.' })
  tipo!: 'dependente' | 'menor';

  @ApiPropertyOptional({ description: 'Dependente do perfil (tipo dependente)' })
  @ValidateIf((o: IntegranteNovoDto) => o.tipo === 'dependente')
  @IsUUID('4', { message: 'Escolha um dependente.' })
  dependenteId?: string;

  @ApiPropertyOptional({ example: 'Júlia Pires' })
  @ValidateIf((o: IntegranteNovoDto) => o.tipo === 'menor')
  @IsString({ message: 'Informe o nome do atleta.' })
  @MinLength(3, { message: 'O nome do atleta deve ter pelo menos 3 letras.' })
  @MaxLength(150, { message: 'O nome do atleta deve ter no máximo 150 caracteres.' })
  nome?: string;

  @ApiPropertyOptional({ example: '2011-08-02' })
  @ValidateIf((o: IntegranteNovoDto) => o.tipo === 'menor')
  @IsDateString({ strict: true }, { message: 'Informe a data de nascimento do atleta.' })
  nascimento?: string;

  @ApiPropertyOptional({ example: '12345678909' })
  @ValidateIf((o: IntegranteNovoDto) => o.tipo === 'menor')
  @IsString({ message: 'Informe o CPF do atleta.' })
  @MaxLength(14, { message: 'CPF inválido.' })
  cpf?: string;

  @ApiPropertyOptional({ description: 'E-mail do responsável legal, que recebe o link de autorização' })
  @ValidateIf((o: IntegranteNovoDto) => o.tipo === 'menor')
  @IsEmail({}, { message: 'Informe um e-mail válido para o responsável.' })
  @MaxLength(180, { message: 'E-mail do responsável muito longo.' })
  responsavelEmail?: string;

  @ApiPropertyOptional({ example: 'Paula Pires' })
  @IsOptional()
  @IsString()
  @MaxLength(150, { message: 'O nome do responsável deve ter no máximo 150 caracteres.' })
  responsavelNome?: string;

  @ApiPropertyOptional({ enum: CAMISETAS })
  @IsOptional()
  @IsIn(CAMISETAS, { message: 'Tamanho de camiseta inválido.' })
  camiseta?: (typeof CAMISETAS)[number];
}
