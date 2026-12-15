import { ConflictException } from '@nestjs/common';
import {
  textoDoPlacar,
  type ConflitoPlacar,
  type EstadoPartida,
  type Placar,
  type RegistroPartida,
  type RegistrosPartidas,
} from '@festival-de-verao/shared-types';
import type { Prisma } from '@prisma/client';

/** Campos do registro da partida que o painel e o placar ao vivo usam. */
export const PARTIDA_REGISTRO = {
  partidaId: true,
  estado: true,
  placar: true,
  versao: true,
  finalizadaEm: true,
  semHorario: true,
  atualizadoPor: true,
  updatedAt: true,
} as const;

export type PartidaRegistroRow = Prisma.PartidaPlacarGetPayload<{ select: typeof PARTIDA_REGISTRO }>;

export function registrosDe(rows: PartidaRegistroRow[]): RegistrosPartidas {
  const registros: RegistrosPartidas = {};
  for (const r of rows) {
    const registro: RegistroPartida = {
      versao: r.versao,
      estado: r.estado as EstadoPartida,
      finalizadaEm: r.finalizadaEm?.toISOString() ?? null,
      semHorario: r.semHorario,
      atualizadoPor: r.atualizadoPor,
      atualizadoEm: r.versao > 0 && !r.semHorario ? r.updatedAt.toISOString() : null,
    };
    registros[r.partidaId] = registro;
  }
  return registros;
}

/**
 * Confere a versão que o mesário viu com a atual. Sem versão no pedido (tela aberta antes desta atualização) aceita,
 * como antes; com versão diferente recusa com 409 e conta o que está valendo agora.
 */
export function conferirVersao(
  partidaId: string,
  esperada: number | undefined | null,
  atual: { versao: number; placar: Placar | null; por: string | null; em: Date | null },
): void {
  if (esperada == null || esperada === atual.versao) return;
  const quando = atual.em
    ? ` às ${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(atual.em)}`
    : '';
  const quem = atual.por ? `${atual.por} mudou` : 'Outra pessoa mudou';
  const corpo: ConflitoPlacar = {
    statusCode: 409,
    message: `${quem} este placar${quando}: agora está ${textoDoPlacar(atual.placar)}. Nada foi salvo; confira e salve de novo se precisar.`,
    conflito: {
      partidaId,
      versao: atual.versao,
      placar: atual.placar,
      por: atual.por,
      em: atual.em?.toISOString() ?? null,
    },
  };
  throw new ConflictException(corpo);
}
