import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { problemaDaSenha } from '@festival-de-verao/shared-types';
import { CreateGestorDto } from '../../admin-auth/dtos/create-gestor.dto';
import { TrocarSenhaAdminDto } from '../../admin-auth/dtos/trocar-senha-admin.dto';
import { UpdateGestorDto } from '../../admin-auth/dtos/update-gestor.dto';
import { ResetPasswordDto } from '../../users/dtos/reset-password.dto';
import { CreateUserDto } from '../../users/dtos/create-user.dto';

describe('problemaDaSenha (regra única de senha)', () => {
  it('aceita 8 caracteres ou mais com letras e números', () => {
    expect(problemaDaSenha('Praia2027')).toBeNull();
  });

  it('recusa senha curta, sem número ou sem letra', () => {
    expect(problemaDaSenha('abc123')).toMatch(/8 caracteres/);
    expect(problemaDaSenha('somenteletras')).toMatch(/letras e números/);
    expect(problemaDaSenha('12345678')).toMatch(/letras e números/);
  });

  it('recusa senha comum, sem diferenciar maiúsculas', () => {
    expect(problemaDaSenha('senha123')).toMatch(/muito comum/);
    expect(problemaDaSenha('Senha123')).toMatch(/muito comum/);
    expect(problemaDaSenha('1q2w3e4r')).toMatch(/muito comum/);
  });

  it('recusa mais de 100 caracteres', () => {
    expect(problemaDaSenha(`a1${'x'.repeat(99)}`)).toMatch(/100 caracteres/);
  });
});

/** Todo lugar onde alguém escolhe uma senha usa a mesma regra. */
describe('DTOs com senha nova', () => {
  const casos: Array<[string, new () => object, string, Record<string, unknown>]> = [
    ['cadastro', CreateUserDto, 'senha', {}],
    ['redefinir senha', ResetPasswordDto, 'novaSenha', { token: 'a'.repeat(64) }],
    ['gestor novo', CreateGestorDto, 'senha', { nome: 'Gestor', email: 'g@x.com' }],
    ['gestor editado', UpdateGestorDto, 'senha', {}],
    ['trocar senha do painel', TrocarSenhaAdminDto, 'novaSenha', { senhaAtual: 'Atual1234' }],
  ];

  const errosDoCampo = (Dto: new () => object, campo: string, valor: string, resto: Record<string, unknown>) =>
    validateSync(plainToInstance(Dto, { ...resto, [campo]: valor })).filter((e) => e.property === campo);

  it.each(casos)('%s recusa senha sem número e senha comum', (_nome, Dto, campo, resto) => {
    expect(errosDoCampo(Dto, campo, 'somenteletras', resto)).not.toHaveLength(0);
    expect(errosDoCampo(Dto, campo, 'senha123', resto)).not.toHaveLength(0);
  });

  it.each(casos)('%s aceita senha boa', (_nome, Dto, campo, resto) => {
    expect(errosDoCampo(Dto, campo, 'Praia2027', resto)).toHaveLength(0);
  });
});
