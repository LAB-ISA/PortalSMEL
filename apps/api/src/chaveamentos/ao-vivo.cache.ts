import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';
import type { AoVivoEvento } from '@festival-de-verao/shared-types';

/** Quanto tempo o placar ao vivo de um evento fica guardado na memória, no máximo. */
export const VALIDADE_AO_VIVO_MS = 5_000;
/** Teto de eventos guardados (o slug vem da rota pública). */
const MAX_EVENTOS = 200;

interface Entrada {
  valor: Promise<AoVivoEvento>;
  expira: number;
}

/**
 * Cache curto do placar ao vivo, por evento. Com 1.000 pessoas olhando, o banco é lido no máximo uma vez a cada
 * 5 s por evento; quem pede ao mesmo tempo espera a mesma leitura (uma só). Qualquer mudança de placar, agenda,
 * sorteio ou substituição apaga a entrada do evento na hora, então ninguém espera os 5 s para ver o que mudou.
 *
 * Fica na memória da API, que roda num processo só (infra/ecosystem.config.example.cjs). Com mais processos, cada um
 * teria o seu cache e o atraso máximo continuaria sendo os 5 s. Quem invalida aqui também avisa as telas abertas
 * (`mudancas`, usado pelo SSE); com mais de um processo, o aviso só alcançaria as telas ligadas ao mesmo processo.
 */
@Injectable()
export class AoVivoCache {
  private readonly entradas = new Map<string, Entrada>();
  /** Trocável nos testes. */
  agora: () => number = () => Date.now();
  /** Slug do evento cujo placar acabou de mudar. */
  readonly mudancas = new Subject<string>();

  obter(eventoSlug: string, carregar: () => Promise<AoVivoEvento>): Promise<AoVivoEvento> {
    const agora = this.agora();
    const atual = this.entradas.get(eventoSlug);
    if (atual && atual.expira > agora) return atual.valor;
    if (this.entradas.size >= MAX_EVENTOS) this.limparVencidas(agora);
    const valor = carregar();
    const entrada = { valor, expira: agora + VALIDADE_AO_VIVO_MS };
    this.entradas.set(eventoSlug, entrada);
    // Erro (evento inexistente, banco fora) não fica guardado.
    valor.catch(() => {
      if (this.entradas.get(eventoSlug) === entrada) this.entradas.delete(eventoSlug);
    });
    return valor;
  }

  invalidar(eventoSlug: string): void {
    this.entradas.delete(eventoSlug);
    this.mudancas.next(eventoSlug);
  }

  private limparVencidas(agora: number) {
    for (const [slug, e] of this.entradas) if (e.expira <= agora) this.entradas.delete(slug);
    if (this.entradas.size >= MAX_EVENTOS) this.entradas.clear();
  }
}

/** Versão do conteúdo: muda sempre que algo visível muda (a hora de montagem não conta). */
export function versaoDoAoVivo(dados: Omit<AoVivoEvento, 'versao'>): string {
  return createHash('sha1').update(JSON.stringify(dados.categorias)).update(dados.atualizadoEm).digest('base64url').slice(0, 16);
}
