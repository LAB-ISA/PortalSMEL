import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Equals, IsBoolean, IsEmail, IsIn, IsISO8601, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CAMISETAS } from './integrante.dto';

const aparar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || undefined : value);

export class BuscarPessoaBalcaoQueryDto {
  @ApiProperty({ example: '529.982.247-25' })
  @IsString({ message: 'Informe o CPF.' })
  @MaxLength(20)
  cpf!: string;
}

export class CriarPessoaBalcaoDto {
  @ApiProperty({ example: 'João da Silva' })
  @IsString({ message: 'Informe o nome completo.' })
  @MinLength(3, { message: 'Informe o nome completo.' })
  @MaxLength(150)
  nomeCompleto!: string;

  @ApiProperty({ example: '529.982.247-25' })
  @IsString({ message: 'Informe o CPF.' })
  @MaxLength(20)
  cpf!: string;

  @ApiProperty({ example: '1980-01-02' })
  @IsISO8601({ strict: true }, { message: 'Data de nascimento inválida.' })
  dataNascimento!: string;

  @ApiPropertyOptional({ description: 'Sem e-mail, a conta usa um endereço técnico e não recebe avisos.' })
  @IsOptional()
  @Transform(aparar)
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(180)
  email?: string;

  @ApiPropertyOptional({ example: '22998765432' })
  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(20)
  telefone?: string;
}

export class InscreverBalcaoDto {
  @ApiProperty()
  @IsUUID('4', { message: 'Pessoa inválida.' })
  usuarioId!: string;

  @ApiProperty()
  @IsUUID('4', { message: 'Categoria inválida.' })
  categoriaId!: string;

  @ApiPropertyOptional({ enum: CAMISETAS })
  @IsOptional()
  @IsIn(CAMISETAS, { message: 'Tamanho de camiseta inválido.' })
  camiseta?: (typeof CAMISETAS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(150)
  emergenciaNome?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(20)
  emergenciaTelefone?: string;

  @ApiProperty()
  @IsBoolean({ message: 'Informe se a pessoa autoriza o uso de imagem.' })
  aceiteImagem!: boolean;

  @ApiProperty({ description: 'A pessoa leu e aceitou o regulamento (declarado no balcão).' })
  @Equals(true, { message: 'A pessoa precisa aceitar o regulamento.' })
  aceiteRegulamento!: true;

  @ApiProperty({ description: 'A pessoa assinou o termo de responsabilidade (declarado no balcão).' })
  @Equals(true, { message: 'A pessoa precisa aceitar o termo de responsabilidade.' })
  aceiteTermo!: true;
}
