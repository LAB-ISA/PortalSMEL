import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, MaxLength } from 'class-validator';

export class ReenviarConfirmacaoDto {
  @ApiProperty({ example: 'samuel@email.com' })
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(180, { message: 'E-mail deve ter no máximo 180 caracteres.' })
  email!: string;
}
