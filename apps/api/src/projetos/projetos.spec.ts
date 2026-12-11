import {
  ArgumentMetadata,
  BadRequestException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminRole } from '@prisma/client';
import { ADMIN_ROLES_KEY } from '../admin-auth/decorators/admin-roles.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { criarExcecaoValidacaoPt } from '../common/pipes/validation-exception.factory';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminProjetosController } from './admin-projetos.controller';
import { EditarProjetoDto } from './dtos/editar-projeto.dto';
import { TrocarImagemProjetoDto } from './dtos/trocar-imagem-projeto.dto';
import { ProjetosController } from './projetos.controller';
import { ProjetosService } from './projetos.service';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: criarExcecaoValidacaoPt,
});

function validar(metatype: ArgumentMetadata['metatype'], corpo: object) {
  return pipe.transform(corpo, { type: 'body', metatype });
}

const turmaRow = {
  id: 't-1',
  nome: 'Turma da manhã',
  diasSemana: ['terça', 'quinta'],
  horario: '8h às 9h',
  local: 'Ginásio',
  faixaEtaria: '7 a 12',
  idadeMinima: 7,
  idadeMaxima: 12,
  vagas: 20,
  matriculasAbertas: true,
  ordem: 1,
};

const projetoRow = {
  id: 'p-1',
  slug: 'escolinha-de-surf',
  nome: 'Escolinha de surf',
  resumo: 'Aulas de surf para crianças.',
  descricao: 'Aulas de surf para crianças e jovens da cidade.',
  publico: 'Crianças e jovens',
  responsavel: 'Professor João',
  contatoWhatsapp: '22999998888',
  icone: 'onda',
  imagem: 'foto.webp',
  imagemDescricao: 'Aula de surf',
  ativo: true,
  turmas: [turmaRow],
};

describe('ProjetosService (público)', () => {
  const projeto = { findMany: jest.fn(), findFirst: jest.fn() };
  const matricula = { groupBy: jest.fn() };
  const imagens = { url: jest.fn((n: string | null) => n) };
  let service: ProjetosService;

  beforeEach(() => {
    jest.resetAllMocks();
    imagens.url.mockImplementation((n: string | null) => n);
    matricula.groupBy.mockResolvedValue([]);
    service = new ProjetosService(
      { projeto, matricula } as unknown as PrismaService,
      imagens as unknown as ImagensPublicasService,
    );
  });

  it('listar filtra ativos e traz as turmas em ordem, com vagas e fila das matrículas', async () => {
    projeto.findMany.mockResolvedValue([projetoRow]);
    matricula.groupBy.mockResolvedValue([
      { turmaId: 't-1', status: 'CONFIRMADA', _count: { _all: 3 } },
      { turmaId: 't-1', status: 'PENDENTE_DOCUMENTOS', _count: { _all: 1 } },
      { turmaId: 't-1', status: 'LISTA_ESPERA', _count: { _all: 2 } },
    ]);
    const lista = await service.listar();
    const args = projeto.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ ativo: true });
    expect(args.include.turmas.orderBy).toEqual({ ordem: 'asc' });
    expect(lista[0]).toMatchObject({
      slug: 'escolinha-de-surf',
      icone: 'onda',
      imagem: 'foto.webp',
    });
    expect(lista[0].turmas[0]).toEqual({
      id: 't-1',
      nome: 'Turma da manhã',
      diasSemana: ['terça', 'quinta'],
      horario: '8h às 9h',
      local: 'Ginásio',
      faixaEtaria: '7 a 12',
      idadeMinima: 7,
      idadeMaxima: 12,
      vagas: 20,
      inscritos: 4,
      listaEspera: 2,
      matriculasAbertas: true,
      documentos: [],
    });
    expect(matricula.groupBy.mock.calls[0][0].where.turmaId).toEqual({ in: ['t-1'] });
  });

  it('projeto inativo ou inexistente pelo slug dá 404', async () => {
    projeto.findFirst.mockResolvedValue(null);
    await expect(service.buscar('x')).rejects.toThrow(
      new NotFoundException('Projeto não encontrado.'),
    );
    expect(projeto.findFirst.mock.calls[0][0].where).toEqual({
      slug: 'x',
      ativo: true,
    });
  });

  it('buscar devolve o projeto ativo', async () => {
    projeto.findFirst.mockResolvedValue(projetoRow);
    await expect(service.buscar('escolinha-de-surf')).resolves.toMatchObject({
      id: 'p-1',
    });
  });
});

describe('ProjetosController', () => {
  it('não sofre rate limit (SkipThrottle)', () => {
    expect(Reflect.getMetadata('THROTTLER:SKIPdefault', ProjetosController)).toBe(true);
  });
});

describe('EditarProjetoDto (whitelist)', () => {
  it.each(['slug', 'ativo', 'icone', 'imagem', 'turmas', 'preco'])(
    'recusa o campo %s com 400',
    async (campo) => {
      await expect(
        validar(EditarProjetoDto, { nome: 'Escolinha', [campo]: 'x' }),
      ).rejects.toThrow(BadRequestException);
    },
  );

  it('WhatsApp com letras ou fora de 10 a 13 dígitos dá 400', async () => {
    for (const valor of ['2299999abcd', '123456789', '12345678901234', '(22) 99999-8888']) {
      await expect(
        validar(EditarProjetoDto, { contatoWhatsapp: valor }),
      ).rejects.toThrow(BadRequestException);
    }
    await expect(
      validar(EditarProjetoDto, { contatoWhatsapp: '5522999998888' }),
    ).resolves.toBeInstanceOf(EditarProjetoDto);
  });

  it('resumo de 10 a 300 e descrição de pelo menos 20', async () => {
    await expect(validar(EditarProjetoDto, { resumo: 'curto' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      validar(EditarProjetoDto, { resumo: 'a'.repeat(301) }),
    ).rejects.toThrow(BadRequestException);
    await expect(validar(EditarProjetoDto, { descricao: 'curta' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      validar(EditarProjetoDto, {
        resumo: 'Resumo válido',
        descricao: 'Descrição com mais de vinte caracteres.',
      }),
    ).resolves.toBeInstanceOf(EditarProjetoDto);
  });

  it('descrição da imagem tem de 1 a 160 caracteres', async () => {
    await expect(validar(TrocarImagemProjetoDto, { descricao: '' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      validar(TrocarImagemProjetoDto, { descricao: 'Aula de surf' }),
    ).resolves.toBeInstanceOf(TrocarImagemProjetoDto);
  });
});

describe('ProjetosService (painel)', () => {
  const projeto = { findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() };
  const matricula = { groupBy: jest.fn() };
  const imagens = {
    url: jest.fn((n: string | null) => n),
    salvar: jest.fn(),
    excluir: jest.fn(),
  };
  let service: ProjetosService;

  beforeEach(() => {
    jest.resetAllMocks();
    imagens.url.mockImplementation((n: string | null) => n);
    matricula.groupBy.mockResolvedValue([]);
    service = new ProjetosService(
      { projeto, matricula } as unknown as PrismaService,
      imagens as unknown as ImagensPublicasService,
    );
  });

  it('listarAdmin traz também os inativos', async () => {
    projeto.findMany.mockResolvedValue([{ ...projetoRow, ativo: false }]);
    const lista = await service.listarAdmin();
    expect(projeto.findMany.mock.calls[0][0].where).toBeUndefined();
    expect(lista[0].ativo).toBe(false);
  });

  it('editar grava só os campos enviados, sem mexer no slug', async () => {
    projeto.findUnique.mockResolvedValue(projetoRow);
    projeto.update.mockResolvedValue({ ...projetoRow, nome: 'Surf 2027' });
    const res = await service.editar('p-1', { nome: '  Surf 2027 ' });
    const args = projeto.update.mock.calls[0][0];
    expect(args.where).toEqual({ id: 'p-1' });
    expect(args.data).toEqual({ nome: 'Surf 2027' });
    expect(res.nome).toBe('Surf 2027');
  });

  it('editar projeto inexistente dá 404', async () => {
    projeto.findUnique.mockResolvedValue(null);
    await expect(service.editar('x', { nome: 'Novo' })).rejects.toThrow(
      new NotFoundException('Projeto não encontrado.'),
    );
  });

  it('trocar a imagem salva a nova, grava a descrição e apaga a antiga', async () => {
    projeto.findUnique.mockResolvedValue(projetoRow);
    imagens.salvar.mockResolvedValue('nova.webp');
    projeto.update.mockResolvedValue({ ...projetoRow, imagem: 'nova.webp' });
    const buffer = Buffer.from('foto');
    const res = await service.trocarImagem('p-1', { buffer }, 'Aula de surf');
    expect(imagens.salvar).toHaveBeenCalledWith(buffer);
    expect(projeto.update.mock.calls[0][0].data).toEqual({
      imagem: 'nova.webp',
      imagemDescricao: 'Aula de surf',
    });
    expect(imagens.excluir).toHaveBeenCalledWith('foto.webp');
    expect(res.imagem).toBe('nova.webp');
  });

  it('trocar a imagem sem arquivo dá 400 e de projeto inexistente dá 404', async () => {
    projeto.findUnique.mockResolvedValue(projetoRow);
    await expect(service.trocarImagem('p-1', undefined, 'x')).rejects.toThrow(
      BadRequestException,
    );
    projeto.findUnique.mockResolvedValue(null);
    await expect(
      service.trocarImagem('x', { buffer: Buffer.from('a') }, 'x'),
    ).rejects.toThrow(NotFoundException);
    expect(imagens.salvar).not.toHaveBeenCalled();
  });

  it('se gravar no banco falhar, apaga a imagem nova e mantém a antiga', async () => {
    projeto.findUnique.mockResolvedValue(projetoRow);
    imagens.salvar.mockResolvedValue('nova.webp');
    projeto.update.mockRejectedValue(new Error('banco fora'));
    await expect(
      service.trocarImagem('p-1', { buffer: Buffer.from('a') }, 'x'),
    ).rejects.toThrow('banco fora');
    expect(imagens.excluir).toHaveBeenCalledWith('nova.webp');
    expect(imagens.excluir).not.toHaveBeenCalledWith('foto.webp');
  });
});

describe('AdminProjetosController', () => {
  const reflector = new Reflector();

  it('só ADMIN, atrás do AdminJwtGuard e do AdminRolesGuard', () => {
    expect(reflector.get(ADMIN_ROLES_KEY, AdminProjetosController)).toEqual([
      AdminRole.ADMIN,
    ]);
    expect(Reflect.getMetadata('__guards__', AdminProjetosController)).toEqual([
      AdminJwtGuard,
      AdminRolesGuard,
    ]);
  });

  it('o AdminRolesGuard barra GESTOR_MODALIDADE', () => {
    const guard = new AdminRolesGuard(reflector);
    const contexto = (role: AdminRole) =>
      ({
        getHandler: () => AdminProjetosController.prototype.editar,
        getClass: () => AdminProjetosController,
        switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
      }) as never;
    expect(() => guard.canActivate(contexto(AdminRole.GESTOR_MODALIDADE))).toThrow();
    expect(guard.canActivate(contexto(AdminRole.ADMIN))).toBe(true);
  });

  it('delega ao ProjetosService', async () => {
    const svc = {
      listarAdmin: jest.fn().mockResolvedValue([]),
      editar: jest.fn().mockResolvedValue({ id: 'p-1' }),
      trocarImagem: jest.fn().mockResolvedValue({ id: 'p-1' }),
    };
    const controller = new AdminProjetosController(svc as unknown as ProjetosService);
    await controller.listar();
    await controller.editar('p-1', { nome: 'X' });
    const arquivo = { buffer: Buffer.from('a') };
    await controller.trocarImagem('p-1', { descricao: 'Foto' }, arquivo);
    expect(svc.editar).toHaveBeenCalledWith('p-1', { nome: 'X' });
    expect(svc.trocarImagem).toHaveBeenCalledWith('p-1', arquivo, 'Foto');
  });
});
