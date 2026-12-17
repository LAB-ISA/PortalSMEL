import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
  ArrayMaxSize,
  IsArray,
  IsNumber,
} from 'class-validator';
import {
  FORMATOS_CHAVEAMENTO,
  MAX_HORARIO_PARTIDA,
  MAX_QUADRA_PARTIDA,
  type FormatoChaveamento,
  ACOES_PARTIDA,
  type AcaoPartida,
  FORA_DA_PROVA,
  MAX_ONDAS_NA_BATERIA,
  TIPOS_PROVA,
  type ForaDaProva,
  type TipoProva,
} from '@festival-de-verao/shared-types';

export class ListarChaveamentosQueryDto {
  @ApiProperty({ description: 'Slug do evento' })
  @IsString({ message: 'Informe o evento.' })
  @IsNotEmpty({ message: 'Informe o evento.' })
  @MaxLength(120)
  evento!: string;
}

export class SortearChaveamentoDto {
  @ApiProperty({ enum: FORMATOS_CHAVEAMENTO })
  @IsIn(FORMATOS_CHAVEAMENTO, { message: 'Escolha o formato do campeonato.' })
  formato!: FormatoChaveamento;

  @ApiPropertyOptional({ description: 'Quantidade de grupos (só em grupos + mata-mata)' })
  @IsOptional()
  @IsInt({ message: 'A quantidade de grupos precisa ser um número inteiro.' })
  @Min(2, { message: 'Informe pelo menos 2 grupos.' })
  @Max(26, { message: 'O sorteio aceita até 26 grupos.' })
  grupos?: number;

  @ApiPropertyOptional({ description: 'Classificados por grupo (só em grupos + mata-mata)' })
  @IsOptional()
  @IsInt({ message: 'Os classificados por grupo precisam ser um número inteiro.' })
  @Min(1, { message: 'Passa pelo menos 1 de cada grupo.' })
  @Max(16)
  classificados?: number;
}

export class NovoParticipanteChaveDto {
  @ApiProperty({ example: 'Equipe Maré Alta' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value))
  @IsString({ message: 'Informe o nome do participante.' })
  @IsNotEmpty({ message: 'Informe o nome do participante.' })
  @MaxLength(200, { message: 'O nome pode ter até 200 caracteres.' })
  nome!: string;
}

export class AtualizarParticipanteChaveDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: 'Cabeça de chave deve ser verdadeiro ou falso.' })
  cabecaDeChave?: boolean;

  @ApiPropertyOptional({ enum: ['NO_SORTEIO', 'ESPERA'] })
  @IsOptional()
  @IsIn(['NO_SORTEIO', 'ESPERA'], { message: 'Situação inválida.' })
  situacao?: 'NO_SORTEIO' | 'ESPERA';
}

export class PontosSetDto {
  @ApiProperty({ example: 21 })
  @IsInt({ message: 'Os pontos do set precisam ser um número inteiro.' })
  @Min(0, { message: 'Os pontos do set não podem ser negativos.' })
  @Max(999, { message: 'Os pontos do set vão até 999.' })
  a!: number;

  @ApiProperty({ example: 18 })
  @IsInt({ message: 'Os pontos do set precisam ser um número inteiro.' })
  @Min(0, { message: 'Os pontos do set não podem ser negativos.' })
  @Max(999, { message: 'Os pontos do set vão até 999.' })
  b!: number;
}

export class RegrasSetsDto {
  @ApiProperty({ description: 'False = pontos corridos (os outros campos são ignorados).' })
  @IsBoolean({ message: 'Informe se a partida é em sets.' })
  emSets!: boolean;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsInt({ message: 'Número de sets inválido.' })
  melhorDe?: number;

  @ApiPropertyOptional({ example: 21 })
  @IsOptional()
  @IsInt({ message: 'Pontos do set inválidos.' })
  pontos?: number;

  @ApiPropertyOptional({ example: 15 })
  @IsOptional()
  @IsInt({ message: 'Pontos do set decisivo inválidos.' })
  pontosDecisivo?: number;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @IsInt({ message: 'Vantagem inválida.' })
  vantagem?: number;

  @ApiPropertyOptional({ example: 7, nullable: true })
  @IsOptional()
  @IsInt({ message: 'Teto inválido.' })
  teto?: number | null;
}

export class PlacarDto {
  @ApiProperty({ example: 2 })
  @IsInt({ message: 'O placar precisa ser um número inteiro.' })
  @Min(0, { message: 'O placar não pode ser negativo.' })
  @Max(999, { message: 'O placar vai até 999.' })
  a!: number;

  @ApiProperty({ example: 1 })
  @IsInt({ message: 'O placar precisa ser um número inteiro.' })
  @Min(0, { message: 'O placar não pode ser negativo.' })
  @Max(999, { message: 'O placar vai até 999.' })
  b!: number;

  @ApiPropertyOptional({ enum: ['a', 'b'], nullable: true, description: 'Vencedor no desempate (mata-mata empatado)' })
  @IsOptional()
  @IsIn(['a', 'b', null], { message: 'Desempate inválido.' })
  desempate?: 'a' | 'b' | null;

  @ApiPropertyOptional({ example: 4, description: 'Placar do desempate (pênaltis, tie-break) do primeiro lado' })
  @IsOptional()
  @IsInt({ message: 'O placar do desempate precisa ser um número inteiro.' })
  @Min(0, { message: 'O placar do desempate não pode ser negativo.' })
  @Max(999, { message: 'O placar do desempate vai até 999.' })
  desempateA?: number | null;

  @ApiPropertyOptional({ example: 3, description: 'Placar do desempate do segundo lado' })
  @IsOptional()
  @IsInt({ message: 'O placar do desempate precisa ser um número inteiro.' })
  @Min(0, { message: 'O placar do desempate não pode ser negativo.' })
  @Max(999, { message: 'O placar do desempate vai até 999.' })
  desempateB?: number | null;

  @ApiPropertyOptional({ description: 'False para atualizar placar ao vivo sem encerrar a partida; true (padrão) para finalizar.' })
  @IsOptional()
  @IsBoolean({ message: 'Informe se a partida foi finalizada.' })
  finalizada?: boolean;

  @ApiPropertyOptional({ type: [PontosSetDto], description: 'Sets encerrados (categorias com sets).' })
  @IsOptional()
  @IsArray({ message: 'Sets inválidos.' })
  @ArrayMaxSize(5, { message: 'São no máximo 5 sets.' })
  @ValidateNested({ each: true })
  @Type(() => PontosSetDto)
  sets?: PontosSetDto[];

  @ApiPropertyOptional({ type: PontosSetDto, nullable: true, description: 'Set em disputa.' })
  @IsOptional()
  @ValidateNested()
  @Type(() => PontosSetDto)
  atual?: PontosSetDto | null;

  @ApiPropertyOptional({ example: 2, description: 'Versão da partida que estava na tela. Diferente da atual (ou ausente) = 409.' })
  @IsOptional()
  @IsInt({ message: 'Versão inválida.' })
  @Min(0, { message: 'Versão inválida.' })
  versao?: number | null;

  @ApiPropertyOptional({ description: 'Identificador único do toque: repetido, não grava duas vezes.' })
  @IsOptional()
  @IsUUID('all', { message: 'Identificador inválido.' })
  operacaoId?: string;
}

export class AcaoPartidaDto {
  @ApiProperty({ enum: ACOES_PARTIDA })
  @IsIn([...ACOES_PARTIDA], { message: 'Ação inválida.' })
  acao!: AcaoPartida;

  @ApiProperty({ example: 2, description: 'Versão da partida que estava na tela.' })
  @IsInt({ message: 'Versão inválida.' })
  @Min(0, { message: 'Versão inválida.' })
  versao!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('all', { message: 'Identificador inválido.' })
  operacaoId?: string;

  @ApiPropertyOptional({ description: 'Motivo da correção (obrigatório ao solicitar).' })
  @IsOptional()
  @IsString({ message: 'Motivo inválido.' })
  @MaxLength(300, { message: 'O motivo vai até 300 caracteres.' })
  motivo?: string;

  @ApiPropertyOptional({ description: 'Placar final (ao finalizar ou pedir correção).' })
  @IsOptional()
  @ValidateNested()
  @Type(() => PlacarDto)
  placar?: PlacarDto;
}

export class VersaoPlacarQueryDto {
  @ApiPropertyOptional({ example: 2, description: 'Versão da partida que estava na tela. Diferente da atual (ou ausente) = 409.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Versão inválida.' })
  @Min(0, { message: 'Versão inválida.' })
  versao?: number;
}

export class AgendaPartidaDto {
  @ApiPropertyOptional({ example: '9h30', nullable: true, description: 'Horário da partida. Vazio tira o horário.' })
  @IsOptional()
  @IsString({ message: 'Horário inválido.' })
  @MaxLength(MAX_HORARIO_PARTIDA, { message: `O horário vai até ${MAX_HORARIO_PARTIDA} caracteres.` })
  horario?: string | null;

  @ApiPropertyOptional({ example: 'Praia da Vila', nullable: true, description: 'Lugar da partida (praia, quadra, campo ou raia). Vazio tira.' })
  @IsOptional()
  @IsString({ message: 'Lugar inválido.' })
  @MaxLength(MAX_QUADRA_PARTIDA, { message: `O lugar vai até ${MAX_QUADRA_PARTIDA} caracteres.` })
  quadra?: string | null;
}

export class RegrasProvaDto {
  @ApiProperty({ enum: TIPOS_PROVA })
  @IsIn([...TIPOS_PROVA], { message: 'Escolha o tipo de prova.' })
  tipo!: TipoProva;

  @ApiProperty({ example: 4 })
  @IsInt({ message: 'Atletas por bateria inválido.' })
  porBateria!: number;

  @ApiProperty({ example: 2 })
  @IsInt({ message: 'Quantidade que passa inválida.' })
  avancam!: number;

  @ApiProperty({ example: 2 })
  @IsInt({ message: 'Quantidade de ondas inválida.' })
  ondas!: number;

  @ApiProperty({ example: 2 })
  @IsInt({ message: 'Casas do tempo inválidas.' })
  casas!: number;
}

export class MarcaDto {
  @ApiProperty()
  @IsUUID('all', { message: 'Identificador inválido.' })
  participanteId!: string;

  @ApiPropertyOptional({ description: 'Tempo em milésimos de segundo.' })
  @IsOptional()
  @IsInt({ message: 'Tempo inválido.' })
  tempo?: number | null;

  @ApiPropertyOptional({ type: [Number], description: 'Notas das ondas, de 0 a 10.' })
  @IsOptional()
  @IsArray({ message: 'Notas inválidas.' })
  @ArrayMaxSize(MAX_ONDAS_NA_BATERIA, { message: 'Há ondas demais.' })
  @IsNumber({ maxDecimalPlaces: 2 }, { each: true, message: 'As notas têm até 2 casas.' })
  ondas?: number[];

  @ApiPropertyOptional({ enum: FORA_DA_PROVA, nullable: true })
  @IsOptional()
  @IsIn([...FORA_DA_PROVA, null], { message: 'Situação inválida.' })
  fora?: ForaDaProva | null;
}

export class SalvarBateriaDto {
  @ApiProperty({ example: 0 })
  @IsInt({ message: 'Versão inválida.' })
  @Min(0, { message: 'Versão inválida.' })
  versao!: number;

  @ApiProperty()
  @IsBoolean({ message: 'Informe se a bateria foi finalizada.' })
  finalizar!: boolean;

  @ApiProperty({ type: [MarcaDto] })
  @IsArray({ message: 'Resultados inválidos.' })
  @ArrayMaxSize(40, { message: 'Resultados demais.' })
  @ValidateNested({ each: true })
  @Type(() => MarcaDto)
  marcas!: MarcaDto[];
}

export class SubstituirParticipanteDto {
  @ApiProperty({ description: 'Quem desistiu' })
  @IsUUID('all', { message: 'Identificador inválido.' })
  saiId!: string;

  @ApiProperty({ description: 'Quem entra (da lista de espera)' })
  @IsUUID('all', { message: 'Identificador inválido.' })
  entraId!: string;
}

/** Id de partida montado pelas regras (g0-r1-p2, m1-0). */
export const PARTIDA_ID = /^(g\d{1,2}-r\d{1,3}-p\d{1,3}|m\d{1,2}-\d{1,3}|f\d{1,2}-b\d{1,3})$/;
export function partidaIdValido(id: string): boolean {
  return PARTIDA_ID.test(id);
}
