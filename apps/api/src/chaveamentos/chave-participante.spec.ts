import {
  aoVivoDaChave,
  minhaChaveDaChave,
  montarChave,
  partidasDaChave,
  sortear,
  textoAgenda,
  type Agenda,
  type EstruturaChave,
  type Placares,
} from '@festival-de-verao/shared-types';

function semente(n: number) {
  let s = n;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}

const gente = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, cabecaDeChave: false }));
const nomes = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i + 1}`, `Atleta ${i + 1}`]));

/** Mata-mata de 4: duas semifinais e a final. */
const mataMata4 = (): EstruturaChave => sortear(gente(4), { formato: 'MATA_MATA' }, semente(7));

/** Placar em que o primeiro lado vence. */
const vence = { a: 2, b: 0, desempate: null, penaltis: null } as const;

describe('textoAgenda', () => {
  it('limpa espaços, corta no máximo e devolve null quando vazio', () => {
    expect(textoAgenda('  Quadra   2 ', 60)).toBe('Quadra 2');
    expect(textoAgenda('   ', 60)).toBeNull();
    expect(textoAgenda(null, 60)).toBeNull();
    expect(textoAgenda(undefined, 60)).toBeNull();
    expect(textoAgenda('123456789', 4)).toBe('1234');
  });
});

describe('aoVivoDaChave', () => {
  it('antes de qualquer placar: sorteado, com as próximas e hora/quadra da agenda', () => {
    const estrutura = mataMata4();
    const chave = montarChave(estrutura, {}, nomes(4));
    const primeira = chave.proximas[0].id;
    const agenda: Agenda = { [primeira]: { horario: '9h30', quadra: 'Quadra 2' } };
    const r = aoVivoDaChave(chave, agenda);
    expect(r.situacao).toBe('sorteado');
    expect(r.campeao).toBeNull();
    expect(r.recentes).toEqual([]);
    expect(r.proximas).toHaveLength(2);
    expect(r.proximas[0]).toMatchObject({ id: primeira, horario: '9h30', quadra: 'Quadra 2', situacao: 'pronta' });
    expect(r.proximas[1]).toMatchObject({ horario: null, quadra: null });
    expect(r.encerradas).toBe(0);
    expect(r.total).toBe(3);
  });

  it('com placar: em andamento, a partida lançada vira resultado recente e a final ainda espera', () => {
    const estrutura = mataMata4();
    const antes = montarChave(estrutura, {}, nomes(4));
    const placares: Placares = { [antes.proximas[0].id]: { ...vence } };
    const r = aoVivoDaChave(montarChave(estrutura, placares, nomes(4)), {});
    expect(r.situacao).toBe('em_andamento');
    expect(r.recentes).toHaveLength(1);
    expect(r.recentes[0].placar).toMatchObject({ a: 2, b: 0 });
    expect(r.recentes[0].vencedor).toBe('a');
    expect(r.proximas).toHaveLength(1);
    expect(r.encerradas).toBe(1);
  });

  it('com campeão: encerrado, com o nome do campeão e a final entre os recentes', () => {
    const estrutura = mataMata4();
    let placares: Placares = {};
    for (let i = 0; i < 3; i++) {
      const pronta = montarChave(estrutura, placares, nomes(4)).proximas[0];
      placares = { ...placares, [pronta.id]: { ...vence } };
    }
    const chave = montarChave(estrutura, placares, nomes(4));
    const r = aoVivoDaChave(chave, {});
    expect(r.situacao).toBe('encerrado');
    expect(r.campeao).toBe(chave.campeao!.nome);
    expect(r.proximas).toEqual([]);
    expect(r.recentes[0].rotulo).toBe('Final');
    expect(r.encerradas).toBe(3);
  });

  it('folga não conta como jogo nem aparece', () => {
    const estrutura = sortear(gente(3), { formato: 'MATA_MATA' }, semente(3));
    const chave = montarChave(estrutura, {}, nomes(3));
    const r = aoVivoDaChave(chave, {});
    expect(r.total).toBe(partidasDaChave(chave).filter((p) => p.situacao !== 'folga').length);
    expect(r.proximas.every((p) => p.a !== 'Folga' && p.b !== 'Folga')).toBe(true);
  });

  it('respeita o limite de partidas listadas', () => {
    const estrutura = sortear(gente(16), { formato: 'MATA_MATA' }, semente(5));
    const r = aoVivoDaChave(montarChave(estrutura, {}, nomes(16)), {}, 3);
    expect(r.proximas).toHaveLength(3);
  });

  it('partida com placar parcial aparece em emAndamento sem contar como encerrada', () => {
    const estrutura = mataMata4();
    const jogo = montarChave(estrutura, {}, nomes(4)).proximas[0];
    const chave = montarChave(estrutura, { [jogo.id]: { a: 12, b: 10, desempate: null, finalizada: false } }, nomes(4));
    const r = aoVivoDaChave(chave, { [jogo.id]: { horario: '14:00', quadra: 'Quadra 1' } });
    expect(r.situacao).toBe('em_andamento');
    expect(r.campeao).toBeNull();
    expect(r.encerradas).toBe(0);
    expect(r.emAndamento).toHaveLength(1);
    expect(r.emAndamento[0]).toMatchObject({ id: jogo.id, situacao: 'em_andamento', placar: { a: 12, b: 10 }, horario: '14:00', quadra: 'Quadra 1' });
    expect(r.proximas.some((p) => p.id === jogo.id)).toBe(false);
    expect(r.recentes).toEqual([]);
  });
});

describe('minhaChaveDaChave', () => {
  it('antes dos placares: sorteado, com o adversário, a hora e a quadra', () => {
    const estrutura = mataMata4();
    const chave = montarChave(estrutura, {}, nomes(4));
    const jogo = chave.proximas[0];
    const eu = jogo.a.participanteId!;
    const agenda: Agenda = { [jogo.id]: { horario: '10h', quadra: 'Quadra 1' } };
    const r = minhaChaveDaChave(chave, eu, agenda);
    expect(r.situacao).toBe('sorteado');
    expect(r.proxima).toMatchObject({ id: jogo.id, adversario: jogo.b.nome, adversarioDefinido: true, horario: '10h', quadra: 'Quadra 1', situacao: 'pronta' });
    // A final só entra na lista dele quando ele vencer a semifinal (antes, os dois lados são "vencedor de...").
    expect(r.partidas).toHaveLength(1);
  });

  it('o placar é do ponto de vista de quem consulta, de qualquer lado', () => {
    const estrutura = mataMata4();
    const antes = montarChave(estrutura, {}, nomes(4));
    const jogo = antes.proximas[0];
    const chave = montarChave(estrutura, { [jogo.id]: { a: 3, b: 1, desempate: null, penaltis: null } }, nomes(4));

    const ladoA = minhaChaveDaChave(chave, jogo.a.participanteId!, {});
    expect(ladoA.partidas[0]).toMatchObject({ resultado: 'venceu', placar: { meu: 3, dele: 1 } });
    expect(ladoA.situacao).toBe('em_andamento');
    expect(ladoA.proxima).toMatchObject({ rotulo: 'Final', adversarioDefinido: false, situacao: 'aguardando' });

    const ladoB = minhaChaveDaChave(chave, jogo.b.participanteId!, {});
    expect(ladoB.partidas[0]).toMatchObject({ resultado: 'perdeu', placar: { meu: 1, dele: 3 } });
    expect(ladoB.situacao).toBe('eliminado');
    expect(ladoB.proxima).toBeNull();
  });

  it('empate decidido nos pênaltis: o placar do desempate também vira do ponto de vista dele', () => {
    const estrutura = mataMata4();
    const jogo = montarChave(estrutura, {}, nomes(4)).proximas[0];
    const chave = montarChave(estrutura, { [jogo.id]: { a: 1, b: 1, desempate: 'b', penaltis: { a: 3, b: 4 } } }, nomes(4));
    const b = minhaChaveDaChave(chave, jogo.b.participanteId!, {}).partidas[0];
    expect(b).toMatchObject({ resultado: 'venceu', placar: { meu: 1, dele: 1, meuDesempate: 4, deleDesempate: 3 } });
  });

  it('o campeão fica como campeão e os outros, encerrados ou eliminados', () => {
    const estrutura = mataMata4();
    let placares: Placares = {};
    for (let i = 0; i < 3; i++) {
      const pronta = montarChave(estrutura, placares, nomes(4)).proximas[0];
      placares = { ...placares, [pronta.id]: { ...vence } };
    }
    const chave = montarChave(estrutura, placares, nomes(4));
    expect(minhaChaveDaChave(chave, chave.campeao!.participanteId, {}).situacao).toBe('campeao');
    const outros = ['p1', 'p2', 'p3', 'p4'].filter((id) => id !== chave.campeao!.participanteId);
    for (const id of outros) expect(minhaChaveDaChave(chave, id, {}).situacao).toBe('eliminado');
  });

  it('todos contra todos: acompanha as rodadas e, no fim, quem não ganhou está encerrado', () => {
    const estrutura = sortear(gente(3), { formato: 'TODOS_CONTRA_TODOS' }, semente(2));
    let placares: Placares = {};
    expect(minhaChaveDaChave(montarChave(estrutura, placares, nomes(3)), 'p1', {}).partidas).toHaveLength(2);
    for (let i = 0; i < 3; i++) {
      const pronta = montarChave(estrutura, placares, nomes(3)).proximas[0];
      placares = { ...placares, [pronta.id]: { ...vence } };
    }
    const chave = montarChave(estrutura, placares, nomes(3));
    expect(chave.campeao).not.toBeNull();
    const situacoes = ['p1', 'p2', 'p3'].map((id) => minhaChaveDaChave(chave, id, {}).situacao);
    expect(situacoes.filter((s) => s === 'campeao')).toHaveLength(1);
    expect(situacoes.filter((s) => s === 'encerrado')).toHaveLength(2);
  });

  it('grupos + mata-mata: quem não passa dos grupos aparece como eliminado', () => {
    const estrutura = sortear(gente(8), { formato: 'GRUPOS_MATA_MATA', grupos: 2, classificados: 2 }, semente(4));
    let placares: Placares = {};
    // Joga todos os jogos de grupo com o primeiro lado vencendo.
    for (const p of partidasDaChave(montarChave(estrutura, {}, nomes(8))).filter((p) => !p.eliminatoria)) {
      placares = { ...placares, [p.id]: { ...vence } };
    }
    const chave = montarChave(estrutura, placares, nomes(8));
    const classificados = new Set(chave.mataMata[0].partidas.flatMap((p) => [p.a.participanteId, p.b.participanteId]));
    const fora = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'].filter((id) => !classificados.has(id));
    expect(fora).toHaveLength(4);
    for (const id of fora) expect(minhaChaveDaChave(chave, id, {}).situacao).toBe('eliminado');
    for (const id of classificados) expect(minhaChaveDaChave(chave, id!, {}).situacao).not.toBe('eliminado');
  });

  it('partida em andamento aparece como proxima com placar parcial e sem resultado final', () => {
    const estrutura = mataMata4();
    const jogo = montarChave(estrutura, {}, nomes(4)).proximas[0];
    const chave = montarChave(estrutura, { [jogo.id]: { a: 8, b: 9, desempate: null, finalizada: false } }, nomes(4));
    const r = minhaChaveDaChave(chave, jogo.a.participanteId!, {});
    expect(r.situacao).toBe('em_andamento');
    expect(r.proxima).toMatchObject({ id: jogo.id, situacao: 'em_andamento', resultado: null, placar: { meu: 8, dele: 9 } });
  });
});
