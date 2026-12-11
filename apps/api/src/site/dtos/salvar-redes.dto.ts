import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, ValidateIf } from 'class-validator';

/**
 * Só o nome do perfil (o front já tira o "@" e o link). O site monta o endereço sempre em instagram.com,
 * então nada de domínio vindo daqui. `null` ou vazio = o site não mostra Instagram.
 */
export class SalvarRedesDto {
  @ApiProperty({ nullable: true, example: 'esporte.saquarema' })
  @ValidateIf((o: SalvarRedesDto) => o.instagram !== null && o.instagram !== '')
  @IsString({ message: 'Informe o perfil do Instagram em formato de texto.' })
  @Matches(/^[A-Za-z0-9._]{1,30}$/, {
    message: 'O perfil só pode ter letras, números, ponto e sublinhado, até 30 caracteres.',
  })
  instagram!: string | null;
}
