import {
  classificacaoDaProva,
  formatarTempo,
  lerTempo,
  MODELOS_PROVA,
  montarProva,
  salvarBateria,
  tabelaDaBateria,
  temMarca,
  validarMarcas,
  validarRegrasProva,
  type Marca,
  type Prova,
} from '@festival-de-verao/shared-types';

const ids = ['1', '2', '3', '4', '5', '6', '7', '8'];
const nomes = Object.fromEntries(ids.map((i) => [i, `Atleta ${i}`]));

/** Finaliza a bateria dando a cada atleta a marca calculada pelo número dele. */
const correr = (p: Prova, id: string, marca: (n: number) => Marca): Prova => {
  const b = p.fases.flat().find((x) => x.id === id)!;
  return salvarBateria(p, id, Object.fromEntries(b.participantes.map((x) => [x, marca(Number(x))])), true);
};

describe('provas em baterias', () => {
  it('lê e mostra tempos', () => {
    expect(lerTempo('1:23,45')).toBe(83450);
    expect(lerTempo('59.9')).toBe(59900);
    expect(lerTempo('1:2:3')).toBe(3723000);
    expect(lerTempo('abc')).toBeNull();
    expect(formatarTempo(83450, 2)).toBe('1:23,45');
    expect(formatarTempo(9500, 1)).toBe('9,5');
  });

  it('notas: os dois melhores de cada bateria passam para a final, que dá a classificação', () => {
    let p = montarProva(ids, MODELOS_PROVA.notas, () => 0.3);
    expect(p.fases[0].map((b) => b.participantes.length)).toEqual([4, 4]);
    p = correr(p, 'f0-b0', (n) => ({ ondas: [n, n / 2, 0.5] }));
    expect(p.fases).toHaveLength(1);
    p = correr(p, 'f0-b1', (n) => ({ ondas: [n, n / 2] }));
    expect(p.fases).toHaveLength(2);
    expect(p.fases[1]).toHaveLength(1);
    expect(classificacaoDaProva(p, nomes)).toBeNull();
    p = correr(p, 'f1-b0', (n) => ({ ondas: [n] }));
    const c = classificacaoDaProva(p, nomes)!;
    expect(c).toHaveLength(8);
    expect(c[0].participanteId).toBe('8');
  });

  it('não muda bateria depois que a fase seguinte começou', () => {
    let p = montarProva(ids, MODELOS_PROVA.notas, () => 0.3);
    p = correr(p, 'f0-b0', (n) => ({ ondas: [n] }));
    p = correr(p, 'f0-b1', (n) => ({ ondas: [n] }));
    p = salvarBateria(p, 'f1-b0', { [p.fases[1][0].participantes[0]]: { ondas: [5] } }, false);
    expect(temMarca(p)).toBe(true);
    expect(() => correr(p, 'f0-b0', (n) => ({ ondas: [n] }))).toThrow('A fase seguinte já começou');
  });

  it('tempo: final direta ordena todas as baterias juntas e deixa de fora quem não terminou', () => {
    let p = montarProva(ids, { ...MODELOS_PROVA.tempo, porBateria: 4 }, () => 0.3);
    p = correr(p, 'f0-b0', (n) => (n === 1 ? { fora: 'nao_terminou' } : { tempo: n * 1000 }));
    p = correr(p, 'f0-b1', (n) => (n === 1 ? { fora: 'nao_terminou' } : { tempo: n * 1000 }));
    expect(classificacaoDaProva(p, nomes)!.map((x) => x.participanteId)).toEqual(['2', '3', '4', '5', '6', '7', '8']);
  });

  it('empate divide a posição e finalizar pede a marca de todos', () => {
    const p = montarProva(['1', '2', '3'], MODELOS_PROVA.tempo, () => 0.3);
    const b = p.fases[0][0];
    expect(validarMarcas(p, b, { '1': { tempo: 1000 } }, true, nomes)[0]).toMatch(/^Falta o resultado/);
    expect(validarMarcas(p, b, { '1': { ondas: [11] } }, false, nomes)).not.toEqual([]);
    const fim = correr(p, b.id, (n) => ({ tempo: n === 3 ? 2000 : 1000 }));
    expect(tabelaDaBateria(fim, fim.fases[0][0], nomes).map((l) => l.posicao)).toEqual([1, 1, 3]);
  });

  it('não aceita regra que nunca chega à final', () => {
    expect(validarRegrasProva({ ...MODELOS_PROVA.notas, avancam: 3 })).not.toEqual([]);
    expect(validarRegrasProva({ ...MODELOS_PROVA.notas, avancam: 0 })).not.toEqual([]);
  });
});
