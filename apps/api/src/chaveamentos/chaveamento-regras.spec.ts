import {
  montarChave,
  nomesUnicos,
  resultadoDaChave,
  validarResultado,
  ordemDaChave,
  participantesDaEstrutura,
  partidasDaChave,
  rodadasTodosContraTodos,
  sortear,
  substituirNaEstrutura,
  validarConfigSorteio,
  validarPlacar,
  type EstruturaChave,
  type Placares,
} from '@festival-de-verao/shared-types';

/** Gerador previsível para os testes. */
function semente(n: number) {
  let s = n;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}

const gente = (n: number, cabecas: string[] = []) =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, cabecaDeChave: cabecas.includes(`p${i + 1}`) }));
const nomes = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i + 1}`, `Atleta ${i + 1}`]));

describe('ordemDaChave', () => {
  it('afasta os melhores rankings', () => {
    expect(ordemDaChave(2)).toEqual([1, 2]);
    expect(ordemDaChave(4)).toEqual([1, 4, 2, 3]);
    expect(ordemDaChave(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });
});

describe('validarConfigSorteio', () => {
  it('exige ao menos 2 participantes', () => {
    expect(validarConfigSorteio(1, { formato: 'MATA_MATA' })).toHaveLength(1);
    expect(validarConfigSorteio(2, { formato: 'MATA_MATA' })).toEqual([]);
  });
  it('confere grupos e classificados', () => {
    expect(validarConfigSorteio(8, { formato: 'GRUPOS_MATA_MATA', grupos: 2, classificados: 2 })).toEqual([]);
    expect(validarConfigSorteio(3, { formato: 'GRUPOS_MATA_MATA', grupos: 2, classificados: 1 })[0]).toMatch(/pelo menos 4/);
    expect(validarConfigSorteio(8, { formato: 'GRUPOS_MATA_MATA', grupos: 2, classificados: 4 })[0]).toMatch(/no máximo 3/);
    expect(validarConfigSorteio(8, { formato: 'GRUPOS_MATA_MATA', grupos: 1, classificados: 1 })[0]).toMatch(/2 grupos/);
  });
});

describe('sortear', () => {
  it('mata-mata com 6: chave de 8, duas folgas e todo mundo uma vez', () => {
    const e = sortear(gente(6), { formato: 'MATA_MATA' }, semente(1));
    expect(e.mataMata).toHaveLength(8);
    expect(e.mataMata!.filter((v) => v.tipo === 'folga')).toHaveLength(2);
    expect(new Set(participantesDaEstrutura(e)).size).toBe(6);
    // folga nunca encontra folga na primeira fase
    for (let i = 0; i < 8; i += 2) expect(e.mataMata![i].tipo === 'folga' && e.mataMata![i + 1].tipo === 'folga').toBe(false);
  });

  it('mata-mata: cabeças de chave em metades opostas e com as folgas', () => {
    for (let s = 1; s <= 20; s++) {
      const e = sortear(gente(6, ['p1', 'p2']), { formato: 'MATA_MATA' }, semente(s));
      const pos = (id: string) => e.mataMata!.findIndex((v) => v.tipo === 'participante' && v.id === id);
      expect(Math.floor(pos('p1') / 4)).not.toBe(Math.floor(pos('p2') / 4));
      const chave = montarChave(e, {}, nomes(6));
      const folgados = chave.mataMata[0].partidas.filter((p) => p.situacao === 'folga').map((p) => p[p.vencedor!].participanteId);
      expect(folgados.sort()).toEqual(['p1', 'p2']);
    }
  });

  it('grupos: um cabeça por grupo e tamanhos equilibrados', () => {
    for (let s = 1; s <= 20; s++) {
      const e = sortear(gente(10, ['p1', 'p2', 'p3']), { formato: 'GRUPOS_MATA_MATA', grupos: 3, classificados: 2 }, semente(s));
      expect(e.grupos.map((g) => g.participantes.length).sort()).toEqual([3, 3, 4]);
      for (const g of e.grupos) expect(g.participantes.filter((p) => ['p1', 'p2', 'p3'].includes(p))).toHaveLength(1);
      expect(e.mataMata).toHaveLength(8);
    }
  });

  it('grupos: 1º de um grupo pega o 2º do outro', () => {
    const e = sortear(gente(8), { formato: 'GRUPOS_MATA_MATA', grupos: 2, classificados: 2 }, semente(3));
    expect(e.mataMata).toEqual([
      { tipo: 'grupo', grupo: 0, posicao: 1 },
      { tipo: 'grupo', grupo: 1, posicao: 2 },
      { tipo: 'grupo', grupo: 1, posicao: 1 },
      { tipo: 'grupo', grupo: 0, posicao: 2 },
    ]);
  });

  it('todos contra todos: um grupo só, sem mata-mata', () => {
    const e = sortear(gente(5), { formato: 'TODOS_CONTRA_TODOS' }, semente(2));
    expect(e.grupos).toHaveLength(1);
    expect(e.mataMata).toBeNull();
  });
});

describe('rodadasTodosContraTodos', () => {
  it('cada par se enfrenta uma vez', () => {
    for (const n of [2, 3, 4, 5, 6, 7]) {
      const ids = Array.from({ length: n }, (_, i) => `x${i}`);
      const pares = rodadasTodosContraTodos(ids).flat().map(([a, b]) => [a, b].sort().join('-'));
      expect(pares).toHaveLength((n * (n - 1)) / 2);
      expect(new Set(pares).size).toBe(pares.length);
    }
  });
});

describe('montarChave', () => {
  const mm: EstruturaChave = {
    formato: 'MATA_MATA',
    grupos: [],
    mataMata: [
      { tipo: 'participante', id: 'p1' },
      { tipo: 'folga' },
      { tipo: 'participante', id: 'p2' },
      { tipo: 'participante', id: 'p3' },
    ],
  };

  it('folga avança sozinha e o vencedor sobe de fase', () => {
    let c = montarChave(mm, {}, nomes(3));
    expect(c.mataMata.map((f) => f.nome)).toEqual(['Semifinal', 'Final']);
    expect(c.mataMata[1].partidas[0].a.participanteId).toBe('p1');
    expect(c.mataMata[1].partidas[0].b.nome).toBe('Vencedor de Semifinal 2');
    expect(c.proximas.map((p) => p.id)).toEqual(['m0-1']);

    c = montarChave(mm, { 'm0-1': { a: 1, b: 1, desempate: 'b' } }, nomes(3));
    expect(c.mataMata[1].partidas[0].b.participanteId).toBe('p3');
    c = montarChave(mm, { 'm0-1': { a: 1, b: 1, desempate: 'b' }, 'm1-0': { a: 3, b: 0, desempate: null } }, nomes(3));
    expect(c.campeao?.participanteId).toBe('p1');
    expect(c.temPlacar).toBe(true);
  });

  it('tabela do grupo e classificados entram no mata-mata quando o grupo acaba', () => {
    const e: EstruturaChave = {
      formato: 'GRUPOS_MATA_MATA',
      grupos: [
        { nome: 'Grupo A', participantes: ['p1', 'p2', 'p3'], classificados: 1 },
        { nome: 'Grupo B', participantes: ['p4', 'p5', 'p6'], classificados: 1 },
      ],
      mataMata: [
        { tipo: 'grupo', grupo: 0, posicao: 1 },
        { tipo: 'grupo', grupo: 1, posicao: 1 },
      ],
    };
    const placares: Placares = {};
    const c0 = montarChave(e, placares, nomes(6));
    for (const p of c0.grupos[0].rodadas.flatMap((r) => r.partidas)) {
      // p2 ganha tudo
      const p2a = p.a.participanteId === 'p2';
      const p2b = p.b.participanteId === 'p2';
      placares[p.id] = { a: p2a ? 2 : 0, b: p2b ? 2 : 0, desempate: null };
    }
    const c = montarChave(e, placares, nomes(6));
    expect(c.grupos[0].completo).toBe(true);
    expect(c.grupos[0].tabela[0]).toMatchObject({ participanteId: 'p2', pontos: 6, vitorias: 2 });
    expect(c.grupos[0].tabela[1].pontos).toBe(1); // p1 x p3 empatou
    expect(c.mataMata[0].partidas[0].a.participanteId).toBe('p2');
    expect(c.mataMata[0].partidas[0].b.nome).toBe('1º do Grupo B');
    expect(c.mataMata[0].partidas[0].situacao).toBe('aguardando');
  });
});

describe('validarPlacar', () => {
  const e: EstruturaChave = {
    formato: 'MATA_MATA',
    grupos: [],
    mataMata: ['p1', 'p2', 'p3', 'p4'].map((id) => ({ tipo: 'participante' as const, id })),
  };

  it('mata-mata empatado pede desempate', () => {
    expect(validarPlacar(e, {}, nomes(4), 'm0-0', { a: 1, b: 1, desempate: null })[0]).toMatch(/desempate/);
    expect(validarPlacar(e, {}, nomes(4), 'm0-0', { a: 1, b: 1, desempate: 'a' })[0]).toMatch(/placar do desempate/);
    expect(validarPlacar(e, {}, nomes(4), 'm0-0', { a: 1, b: 1, desempate: 'a', penaltis: { a: 4, b: 3 } })).toEqual([]);
    expect(validarPlacar(e, {}, nomes(4), 'm0-0', { a: 1, b: 1, desempate: 'b', penaltis: { a: 4, b: 3 } })[0]).toMatch(/não bate/);
    expect(validarPlacar(e, {}, nomes(4), 'm0-0', { a: 1, b: 1, desempate: null, penaltis: { a: 3, b: 3 } })[0]).toMatch(/vencedor/);
    expect(validarPlacar(e, {}, nomes(4), 'm0-0', { a: 2, b: 1, desempate: 'a' })[0]).toMatch(/Desempate só vale/);
  });

  it('não lança em partida sem os dois lados', () => {
    expect(validarPlacar(e, {}, nomes(4), 'm1-0', { a: 1, b: 0, desempate: null })[0]).toMatch(/dois lados/);
  });

  it('não muda quem avançou para uma partida que já tem placar', () => {
    const placares: Placares = {
      'm0-0': { a: 2, b: 0, desempate: null },
      'm0-1': { a: 2, b: 0, desempate: null },
      'm1-0': { a: 1, b: 0, desempate: null },
    };
    expect(validarPlacar(e, placares, nomes(4), 'm0-0', { a: 0, b: 2, desempate: null })[0]).toMatch(/Final/);
    expect(validarPlacar(e, placares, nomes(4), 'm0-0', null)[0]).toMatch(/Final/);
    expect(validarPlacar(e, placares, nomes(4), 'm0-0', { a: 3, b: 0, desempate: null })).toEqual([]);
  });

  it('placar parcial (finalizada=false) permite empate no mata-mata, não avança nem declara campeão', () => {
    const parcial: Placares = {
      'm0-0': { a: 15, b: 15, desempate: null, finalizada: false },
    };
    expect(validarPlacar(e, {}, nomes(4), 'm0-0', parcial['m0-0'])).toEqual([]);
    const chave = montarChave(e, parcial, nomes(4));
    expect(chave.temPlacar).toBe(true);
    expect(chave.campeao).toBeNull();
    expect(chave.mataMata[0].partidas[0].situacao).toBe('em_andamento');
    expect(chave.mataMata[0].partidas[0].vencedor).toBeNull();
    expect(chave.mataMata[1].partidas[0].a.participanteId).toBeNull();

    // Finalizando e depois corrigindo o placar finalizada=true continua permitido
    const encerrada: Placares = {
      'm0-0': { a: 21, b: 18, desempate: null, finalizada: true },
    };
    const depois = montarChave(e, encerrada, nomes(4));
    expect(depois.mataMata[0].partidas[0].situacao).toBe('encerrada');
    expect(depois.mataMata[0].partidas[0].vencedor).toBe('a');
    expect(validarPlacar(e, encerrada, nomes(4), 'm0-0', { a: 21, b: 19, desempate: null, finalizada: true })).toEqual([]);
  });
});

describe('substituirNaEstrutura', () => {
  it('troca o participante onde ele estiver', () => {
    const e = sortear(gente(8), { formato: 'GRUPOS_MATA_MATA', grupos: 2, classificados: 1 }, semente(4));
    const nova = substituirNaEstrutura(e, 'p3', 'p9');
    expect(participantesDaEstrutura(nova)).toContain('p9');
    expect(participantesDaEstrutura(nova)).not.toContain('p3');
    expect(partidasDaChave(montarChave(nova, {}, { ...nomes(8), p9: 'Novo' })).some((p) => p.a.nome === 'Novo' || p.b.nome === 'Novo')).toBe(true);
  });
});

describe('resultadoDaChave', () => {
  const ctx = { dataISO: '2027-01-15', horario: '9h', local: 'Ginásio' };

  it('leva grupos e mata-mata para os resultados, sem as folgas, e passa na validação dos resultados', () => {
    const e = sortear(gente(10), { formato: 'GRUPOS_MATA_MATA', grupos: 2, classificados: 2 }, semente(5));
    const r = resultadoDaChave(e, {}, nomes(10), ctx);
    expect(r.grupos).toHaveLength(2);
    expect(r.grupos![0].jogos).toHaveLength(10);
    expect(r.mataMata!.map((f) => f.nome)).toEqual(['Semifinal', 'Final']);
    expect(r.classificacao).toBeNull();
    const resultado = { eventoSlug: 'x', modalidadeSlug: 'y', categoriaId: 'c', categoria: 'C', publicado: false, classificacao: [], grupos: r.grupos, mataMata: r.mataMata };
    expect(validarResultado(resultado)).toEqual([]);
  });

  it('mata-mata completo vira classificação: campeão, vice e quem caiu antes; desempate vira pênaltis', () => {
    const e: EstruturaChave = {
      formato: 'MATA_MATA',
      grupos: [],
      mataMata: ['p1', 'p2', 'p3', 'p4'].map((id) => ({ tipo: 'participante' as const, id })),
    };
    const placares: Placares = {
      'm0-0': { a: 2, b: 0, desempate: null },
      'm0-1': { a: 1, b: 1, desempate: 'b', penaltis: { a: 3, b: 4 } },
      'm1-0': { a: 0, b: 1, desempate: null },
    };
    const r = resultadoDaChave(e, placares, nomes(4), ctx);
    expect(r.classificacao!.map((c) => c.nome)).toEqual(['Atleta 4', 'Atleta 1', 'Atleta 2', 'Atleta 3']);
    const semi2 = r.mataMata![0].jogos[1];
    expect(semi2.penaltis).toEqual({ mandante: 3, visitante: 4 });
    expect(semi2).toMatchObject({ dataISO: '2027-01-15', horario: '9h', local: 'Ginásio' });
  });

  it('nomes repetidos ficam únicos', () => {
    expect(nomesUnicos(['a', 'b', 'c'], { a: 'Ana', b: 'ana', c: 'Bia' })).toEqual({ a: 'Ana', b: 'ana (2)', c: 'Bia' });
  });
});
