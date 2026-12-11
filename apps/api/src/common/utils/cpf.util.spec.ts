import { limparCpf, validarCpf } from './cpf.util';

describe('cpf.util', () => {
  it('deve limpar caracteres de máscara mantendo apenas dígitos', () => {
    expect(limparCpf('529.982.247-25')).toBe('52998224725');
    expect(limparCpf('  123abc456-78 ')).toBe('12345678');
  });

  it('deve aceitar CPFs válidos com e sem máscara, incluindo caso de resto 10 -> 0', () => {
    expect(validarCpf('52998224725')).toBe(true);
    expect(validarCpf('529.982.247-25')).toBe(true);
    expect(validarCpf('11144477735')).toBe(true);
    // Caso em que o dígito verificador cai em resto 10 -> 0
    expect(validarCpf('12345678909')).toBe(true);
  });

  it('deve rejeitar sequências repetidas, tamanhos incorretos e entradas vazias', () => {
    for (let d = 0; d <= 9; d += 1) {
      expect(validarCpf(String(d).repeat(11))).toBe(false);
    }
    expect(validarCpf('111.111.111-11')).toBe(false);
    expect(validarCpf('5299822472')).toBe(false);
    expect(validarCpf('529982247250')).toBe(false);
    expect(validarCpf('')).toBe(false);
  });

  it('deve rejeitar CPFs com 1º ou 2º dígito verificador adulterado', () => {
    expect(validarCpf('52998224715')).toBe(false);
    expect(validarCpf('52998224724')).toBe(false);
    expect(validarCpf('12345678919')).toBe(false);
    expect(validarCpf('12345678900')).toBe(false);
  });
});
