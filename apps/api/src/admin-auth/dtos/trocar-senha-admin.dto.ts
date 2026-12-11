import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class TrocarSenhaAdminDto {
  @ApiProperty({ example: 'SenhaProvisoria123' })
  @IsString({ message: 'Informe a senha atual em formato de texto.' })
  @IsNotEmpty({ message: 'Informe a senha atual.' })
  @MaxLength(100, { message: 'A senha deve ter no máximo 100 caracteres.' })
  senhaAtual!: string;

  @ApiProperty({ example: 'MinhaSenhaNova123', minLength: 8, maxLength: 100 })
  @IsString({ message: 'Informe a senha nova em formato de texto.' })
  @MinLength(8, { message: 'A senha nova deve ter no mínimo 8 caracteres.' })
  @MaxLength(100, { message: 'A senha nova deve ter no máximo 100 caracteres.' })
  novaSenha!: string;
}
