import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ExcluirContaDto {
  @ApiProperty({ example: 'senha123', description: 'Senha atual, para confirmar o pedido.' })
  @IsString({ message: 'Informe a senha em formato de texto.' })
  @IsNotEmpty({ message: 'Informe a senha para confirmar a exclusão.' })
  @MaxLength(100, { message: 'A senha deve ter no máximo 100 caracteres.' })
  senha!: string;
}
