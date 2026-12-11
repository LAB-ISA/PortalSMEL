import { cabeNaTurma, calcularStatusMatricula, prazoMatricula } from './matricula-regras';

const AGORA = new Date('2027-03-10T12:00:00Z');
const DIA = 24 * 60 * 60 * 1000;

describe('regras da matrícula', () => {
  it('idade é a de hoje, com aniversário exato', () => {
    const turma = { idadeMinima: 7, idadeMaxima: 11 };
    expect(cabeNaTurma('Ana', new Date('2020-03-10T00:00:00Z'), turma, AGORA)).toBeNull();
    expect(cabeNaTurma('Ana', new Date('2020-03-11T00:00:00Z'), turma, AGORA)).toContain('idade mínima');
    expect(cabeNaTurma('Ana', new Date('2015-03-10T00:00:00Z'), turma, AGORA)).toContain('idade máxima');
    expect(cabeNaTurma('Ana', new Date('1950-01-01T00:00:00Z'), { idadeMinima: 60, idadeMaxima: null }, AGORA)).toBeNull();
  });

  it('status sai dos documentos; fila e cancelada não mudam', () => {
    expect(calcularStatusMatricula('PENDENTE_DOCUMENTOS', [])).toBe('CONFIRMADA');
    expect(calcularStatusMatricula('CONFIRMADA', ['aprovado', 'pendente'])).toBe('PENDENTE_DOCUMENTOS');
    expect(calcularStatusMatricula('EM_ANALISE', ['aprovado', 'recusado'])).toBe('PENDENTE_DOCUMENTOS');
    expect(calcularStatusMatricula('PENDENTE_DOCUMENTOS', ['aprovado', 'em_analise'])).toBe('EM_ANALISE');
    expect(calcularStatusMatricula('LISTA_ESPERA', [])).toBe('LISTA_ESPERA');
    expect(calcularStatusMatricula('CANCELADA', ['pendente'])).toBe('CANCELADA');
  });

  it('prazo de 7 dias só enquanto faltam documentos, e não corre esperando confirmar a fila', () => {
    const atual = new Date(AGORA.getTime() + 2 * DIA);
    expect(prazoMatricula('PENDENTE_DOCUMENTOS', 'PENDENTE_DOCUMENTOS', atual, AGORA, false)).toBe(atual);
    expect(prazoMatricula('EM_ANALISE', 'PENDENTE_DOCUMENTOS', null, AGORA, false)).toEqual(new Date(AGORA.getTime() + 7 * DIA));
    expect(prazoMatricula('PENDENTE_DOCUMENTOS', 'EM_ANALISE', atual, AGORA, false)).toBeNull();
    expect(prazoMatricula('PENDENTE_DOCUMENTOS', 'PENDENTE_DOCUMENTOS', null, AGORA, true)).toBeNull();
  });
});
