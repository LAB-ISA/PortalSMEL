// Resultados de exemplo da Copa de Futsal 2026 (copiados de apps/frontend/src/lib/dados.ts). Só para desenvolvimento
// e testes de tela.
import type { Jogo } from '@festival-de-verao/shared-types';
import { DadosResultado } from '../semear';

const GINASIO = 'Ginásio Poliesportivo de Bacaxá';
let numeroJogo = 0;

/** Atalho para os jogos (placar `[mandante, visitante]`). */
function jogo(
  rodada: number,
  dataISO: string,
  horario: string,
  mandante: string,
  placar: [number, number] | undefined,
  visitante: string,
  penaltis?: [number, number],
): Jogo {
  numeroJogo += 1;
  return {
    id: `futsal-${numeroJogo}`,
    rodada,
    dataISO,
    horario,
    local: GINASIO,
    mandante,
    visitante,
    golsMandante: placar?.[0] ?? null,
    golsVisitante: placar?.[1] ?? null,
    penaltis: penaltis ? { mandante: penaltis[0], visitante: penaltis[1] } : null,
  };
}

export const RESULTADOS_FUTSAL: DadosResultado[] = [
  {
    modalidadeSlug: 'futsal',
    categoriaSlug: 'futsal-adulto',
    publicado: true,
    classificacao: [
      { posicao: 1, nome: 'Bacaxá FC' },
      { posicao: 2, nome: 'Unidos de Itaúna' },
      { posicao: 3, nome: 'Jaconé Futsal' },
      { posicao: 4, nome: 'Vilatur EC' },
    ],
    grupos: [
      {
        nome: 'Grupo A',
        equipes: ['Bacaxá FC', 'Vilatur EC', 'Barra Nova FC', 'Raia Futsal'],
        classificados: 2,
        jogos: [
          jogo(1, '2026-10-03', '19h', 'Bacaxá FC', [4, 1], 'Raia Futsal'),
          jogo(1, '2026-10-03', '20h30', 'Vilatur EC', [2, 2], 'Barra Nova FC'),
          jogo(2, '2026-10-10', '19h', 'Bacaxá FC', [3, 2], 'Barra Nova FC'),
          jogo(2, '2026-10-10', '20h30', 'Raia Futsal', [1, 3], 'Vilatur EC'),
          jogo(3, '2026-10-17', '19h', 'Vilatur EC', [2, 2], 'Bacaxá FC'),
          jogo(3, '2026-10-17', '20h30', 'Barra Nova FC', [3, 3], 'Raia Futsal'),
        ],
      },
      {
        nome: 'Grupo B',
        equipes: ['Unidos de Itaúna', 'Jaconé Futsal', 'Porto da Roça EC', 'Gravatá FS'],
        classificados: 2,
        jogos: [
          jogo(1, '2026-10-04', '19h', 'Unidos de Itaúna', [5, 2], 'Gravatá FS'),
          jogo(1, '2026-10-04', '20h30', 'Jaconé Futsal', [3, 1], 'Porto da Roça EC'),
          jogo(2, '2026-10-11', '19h', 'Unidos de Itaúna', [2, 2], 'Jaconé Futsal'),
          jogo(2, '2026-10-11', '20h30', 'Gravatá FS', [0, 4], 'Porto da Roça EC'),
          jogo(3, '2026-10-18', '19h', 'Unidos de Itaúna', [3, 1], 'Porto da Roça EC'),
          jogo(3, '2026-10-18', '20h30', 'Jaconé Futsal', [4, 2], 'Gravatá FS'),
        ],
      },
    ],
    mataMata: [
      {
        nome: 'Semifinal',
        jogos: [
          jogo(4, '2026-10-22', '19h', 'Bacaxá FC', [3, 1], 'Jaconé Futsal'),
          jogo(4, '2026-10-22', '20h30', 'Unidos de Itaúna', [4, 2], 'Vilatur EC'),
        ],
      },
      { nome: 'Disputa de 3º lugar', jogos: [jogo(5, '2026-10-25', '17h', 'Jaconé Futsal', [5, 3], 'Vilatur EC')] },
      { nome: 'Final', jogos: [jogo(5, '2026-10-25', '19h', 'Bacaxá FC', [3, 2], 'Unidos de Itaúna')] },
    ],
  },
  {
    modalidadeSlug: 'futsal',
    categoriaSlug: 'futsal-sub17',
    publicado: true,
    classificacao: [
      { posicao: 1, nome: 'Escolinha Saquá' },
      { posicao: 2, nome: 'Sampaio Correia Jovem' },
      { posicao: 3, nome: 'Porto da Roça' },
      { posicao: 4, nome: 'Itaúna Sub-17' },
    ],
    grupos: [
      {
        nome: 'Grupo único',
        equipes: ['Escolinha Saquá', 'Sampaio Correia Jovem', 'Porto da Roça', 'Itaúna Sub-17'],
        classificados: 2,
        jogos: [
          jogo(1, '2026-10-05', '18h', 'Escolinha Saquá', [3, 0], 'Itaúna Sub-17'),
          jogo(1, '2026-10-05', '19h30', 'Sampaio Correia Jovem', [2, 2], 'Porto da Roça'),
          jogo(2, '2026-10-12', '18h', 'Escolinha Saquá', [2, 1], 'Porto da Roça'),
          jogo(2, '2026-10-12', '19h30', 'Itaúna Sub-17', [1, 2], 'Sampaio Correia Jovem'),
          jogo(3, '2026-10-19', '18h', 'Escolinha Saquá', [1, 1], 'Sampaio Correia Jovem'),
          jogo(3, '2026-10-19', '19h30', 'Porto da Roça', [3, 2], 'Itaúna Sub-17'),
        ],
      },
    ],
    mataMata: [
      {
        nome: 'Final',
        jogos: [jogo(4, '2026-10-24', '18h', 'Escolinha Saquá', [2, 2], 'Sampaio Correia Jovem', [4, 3])],
      },
    ],
  },
];
