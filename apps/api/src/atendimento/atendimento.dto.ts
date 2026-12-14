import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsString, MaxLength } from 'class-validator';

export class BuscarPessoasQuery {
  @ApiProperty({ description: 'Nome, CPF ou e-mail (mínimo 3 caracteres)' })
  @IsString({ message: 'Digite o nome, o CPF ou o e-mail.' })
  @MaxLength(150, { message: 'Busca longa demais.' })
  busca!: string;
}

export class ExcluirPessoaDto {
  @ApiProperty({ description: 'Precisa ser true: a exclusão não tem volta' })
  @Equals(true, { message: 'Confirme a exclusão.' })
  confirmar!: boolean;
}
