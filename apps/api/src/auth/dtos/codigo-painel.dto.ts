import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class ReenviarCodigoPainelDto {
  @ApiProperty({ description: 'Desafio devolvido pelo POST /auth/login' })
  @IsString()
  @IsNotEmpty({ message: 'Entre de novo com sua senha.' })
  @MaxLength(100)
  desafio!: string;
}

export class ConfirmarCodigoPainelDto extends ReenviarCodigoPainelDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Digite os 6 números do código.' })
  codigo!: string;
}
