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
import { AdminEventosController } from './admin-eventos.controller';
import { EditarEventoDto } from './dtos/editar-evento.dto';
import { TrocarImagemEventoDto } from './dtos/trocar-imagem-evento.dto';
import { EventosService } from './eventos.service';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: criarExcecaoValidacaoPt,
});

function validar(metatype: ArgumentMetadata['metatype'], corpo: object) {
  return pipe.transform(corpo, { type: 'body', metatype });
}

const eventoRow = {
  id: 'ev-1',
  slug: 'festival-de-verao',
  nome: 'Festival de Verão',
  edicao: '2027',
  resumo: 'Resumo',
  periodo: 'Janeiro',
  local: 'Saquarema',
  dataInicio: new Date('2027-01-10T00:00:00.000Z'),
  dataFim: new Date('2027-01-31T00:00:00.000Z'),
  destaque: true,
  publicado: false,
  imagem: 'antiga.webp',
  imagemDescricao: 'Foto antiga',
  corPrincipal: null,
  corTexto: null,
  logo: null,
  inscricoesInicio: null,
  inscricoesFim: null,
  modalidades: [],
};

describe('EditarEventoDto (whitelist)', () => {
  it('aceita abertura e fechamento das inscrições em ISO 8601 com fuso, e null', async () => {
    await expect(
      validar(EditarEventoDto, { inscricoesInicio: '2026-12-20T09:00:00-03:00', inscricoesFim: null }),
    ).resolves.toBeDefined();
    await expect(validar(EditarEventoDto, { inscricoesInicio: '20/12/2026 9h' })).rejects.toThrow(BadRequestException);
  });


  it.each(['slug', 'cor', 'publicado', 'destaque', 'logo', 'corPrincipal', 'imagem'])(
    'recusa o campo %s com 400',
    async (campo) => {
      await expect(
        validar(EditarEventoDto, { nome: 'Festival', [campo]: 'x' }),
      ).rejects.toThrow(BadRequestException);
    },
  );

  it('aceita só os campos de texto e as datas AAAA-MM-DD', async () => {
    await expect(
      validar(EditarEventoDto, {
        nome: 'Festival de Verão',
        edicao: '2027',
        resumo: 'Resumo novo',
        periodo: '10 a 31 de janeiro',
        local: 'Saquarema',
        dataInicio: '2027-01-10',
        dataFim: '2027-01-31',
      }),
    ).resolves.toBeInstanceOf(EditarEventoDto);
    await expect(
      validar(EditarEventoDto, { dataInicio: '2027-01-10T00:00:00Z' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('albumUrl: aceita https, vazio e null; recusa http, javascript: e mais de 300 caracteres', async () => {
    for (const ok of ['https://photos.app.goo.gl/abc', '', null]) {
      await expect(validar(EditarEventoDto, { albumUrl: ok })).resolves.toBeInstanceOf(EditarEventoDto);
    }
    for (const ruim of ['http://flickr.com/x', 'javascript:alert(1)', 'https://x.com/' + 'a'.repeat(300)]) {
      await expect(validar(EditarEventoDto, { albumUrl: ruim })).rejects.toThrow(BadRequestException);
    }
  });

  it('descrição da imagem tem de 1 a 160 caracteres', async () => {
    await expect(validar(TrocarImagemEventoDto, { descricao: '' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      validar(TrocarImagemEventoDto, { descricao: 'a'.repeat(161) }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      validar(TrocarImagemEventoDto, { descricao: 'Praia de Itaúna' }),
    ).resolves.toBeInstanceOf(TrocarImagemEventoDto);
  });
});

describe('EventosService (painel)', () => {
  const evento = {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  };
  const imagens = {
    url: jest.fn((n: string | null) => n),
    salvar: jest.fn(),
    excluir: jest.fn(),
  };
  let service: EventosService;

  beforeEach(() => {
    jest.resetAllMocks();
    imagens.url.mockImplementation((n: string | null) => n);
    service = new EventosService(
      { evento } as unknown as PrismaService,
      imagens as unknown as ImagensPublicasService,
    );
  });

  it('listarAdmin traz também os despublicados', async () => {
    evento.findMany.mockResolvedValue([eventoRow]);
    const lista = await service.listarAdmin();
    expect(evento.findMany.mock.calls[0][0].where).toBeUndefined();
    expect(lista[0]).toMatchObject({ slug: 'festival-de-verao', publicado: false });
  });

  it('listarAdmin do gestor de modalidade traz só os eventos das modalidades dele', async () => {
    evento.findMany.mockResolvedValue([]);
    await service.listarAdmin('gestor-1');
    expect(evento.findMany.mock.calls[0][0].where).toEqual({
      modalidades: { some: { coordenadorId: 'gestor-1' } },
    });
  });

  it('editar grava a abertura e o fechamento das inscrições (horário de Brasília vira UTC)', async () => {
    evento.findUnique.mockResolvedValue(eventoRow);
    evento.update.mockResolvedValue(eventoRow);
    await service.editar('ev-1', { inscricoesInicio: '2026-12-20T09:00:00-03:00', inscricoesFim: null });
    expect(evento.update.mock.calls[0][0].data).toEqual({
      inscricoesInicio: new Date('2026-12-20T12:00:00.000Z'),
      inscricoesFim: null,
    });
  });

  it('editar recusa abertura das inscrições depois do fechamento já salvo', async () => {
    evento.findUnique.mockResolvedValue({ ...eventoRow, inscricoesFim: new Date('2026-12-19T12:00:00.000Z') });
    await expect(service.editar('ev-1', { inscricoesInicio: '2026-12-20T09:00:00-03:00' })).rejects.toThrow(
      new BadRequestException('O início das inscrições precisa ser antes do fim.'),
    );
  });

  it('editar recusa dataFim antes de dataInicio (as duas no corpo)', async () => {
    evento.findUnique.mockResolvedValue(eventoRow);
    await expect(
      service.editar('ev-1', { dataInicio: '2027-02-10', dataFim: '2027-02-01' }),
    ).rejects.toThrow(
      new BadRequestException('A data de término não pode ser antes do início.'),
    );
    expect(evento.update).not.toHaveBeenCalled();
  });

  it('editar recusa dataFim antes do início já salvo', async () => {
    evento.findUnique.mockResolvedValue(eventoRow);
    await expect(service.editar('ev-1', { dataFim: '2027-01-05' })).rejects.toThrow(
      'A data de término não pode ser antes do início.',
    );
  });

  it('editar evento inexistente dá 404', async () => {
    evento.findUnique.mockResolvedValue(null);
    await expect(service.editar('x', { nome: 'Novo' })).rejects.toThrow(
      new NotFoundException('Evento não encontrado.'),
    );
  });

  it('editar grava o albumUrl sem espaços e o vazio como null', async () => {
    evento.findUnique.mockResolvedValue(eventoRow);
    evento.update.mockResolvedValue(eventoRow);
    await service.editar('ev-1', { albumUrl: '  https://flickr.com/x  ' });
    expect(evento.update.mock.calls[0][0].data).toEqual({ albumUrl: 'https://flickr.com/x' });
    await service.editar('ev-1', { albumUrl: '' });
    expect(evento.update.mock.calls[1][0].data).toEqual({ albumUrl: null });
  });

  it('editar grava só os campos enviados, sem mexer no slug', async () => {
    evento.findUnique.mockResolvedValue(eventoRow);
    evento.update.mockResolvedValue({ ...eventoRow, nome: 'Festival 2027' });
    const res = await service.editar('ev-1', {
      nome: '  Festival 2027 ',
      dataFim: '2027-02-01',
    });
    const args = evento.update.mock.calls[0][0];
    expect(args.where).toEqual({ id: 'ev-1' });
    expect(args.data).toEqual({
      nome: 'Festival 2027',
      dataFim: new Date('2027-02-01T00:00:00.000Z'),
    });
    expect(res.nome).toBe('Festival 2027');
  });

  it('trocar a imagem salva a nova, grava a descrição e apaga a antiga', async () => {
    evento.findUnique.mockResolvedValue(eventoRow);
    imagens.salvar.mockResolvedValue('nova.webp');
    evento.update.mockResolvedValue({ ...eventoRow, imagem: 'nova.webp' });
    const buffer = Buffer.from('foto');

    const res = await service.trocarImagem('ev-1', { buffer }, 'Praia de Itaúna');

    expect(imagens.salvar).toHaveBeenCalledWith(buffer);
    expect(evento.update.mock.calls[0][0].data).toEqual({
      imagem: 'nova.webp',
      imagemDescricao: 'Praia de Itaúna',
    });
    expect(imagens.excluir).toHaveBeenCalledWith('antiga.webp');
    expect(res.imagem).toBe('nova.webp');
  });

  it('trocar a imagem sem arquivo dá 400 e de evento inexistente dá 404', async () => {
    evento.findUnique.mockResolvedValue(eventoRow);
    await expect(service.trocarImagem('ev-1', undefined, 'x')).rejects.toThrow(
      BadRequestException,
    );
    evento.findUnique.mockResolvedValue(null);
    await expect(
      service.trocarImagem('x', { buffer: Buffer.from('a') }, 'x'),
    ).rejects.toThrow(NotFoundException);
    expect(imagens.salvar).not.toHaveBeenCalled();
  });

  it('se gravar no banco falhar, apaga a imagem nova e mantém a antiga', async () => {
    evento.findUnique.mockResolvedValue(eventoRow);
    imagens.salvar.mockResolvedValue('nova.webp');
    evento.update.mockRejectedValue(new Error('banco fora'));
    await expect(
      service.trocarImagem('ev-1', { buffer: Buffer.from('a') }, 'x'),
    ).rejects.toThrow('banco fora');
    expect(imagens.excluir).toHaveBeenCalledWith('nova.webp');
    expect(imagens.excluir).not.toHaveBeenCalledWith('antiga.webp');
  });
});

describe('AdminEventosController', () => {
  const reflector = new Reflector();

  it('só ADMIN, atrás do AdminJwtGuard e do AdminRolesGuard', () => {
    expect(reflector.get(ADMIN_ROLES_KEY, AdminEventosController)).toEqual([
      AdminRole.ADMIN,
    ]);
    expect(Reflect.getMetadata('__guards__', AdminEventosController)).toEqual([
      AdminJwtGuard,
      AdminRolesGuard,
    ]);
  });

  it('o AdminRolesGuard barra GESTOR_MODALIDADE nas rotas de evento', () => {
    const guard = new AdminRolesGuard(reflector);
    const contexto = (role: AdminRole) =>
      ({
        getHandler: () => AdminEventosController.prototype.editar,
        getClass: () => AdminEventosController,
        switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
      }) as never;
    expect(() => guard.canActivate(contexto(AdminRole.GESTOR_MODALIDADE))).toThrow();
    expect(guard.canActivate(contexto(AdminRole.ADMIN))).toBe(true);
  });

  it('delega ao EventosService', async () => {
    const svc = {
      listarAdmin: jest.fn().mockResolvedValue([]),
      editar: jest.fn().mockResolvedValue({ id: 'ev-1' }),
      trocarImagem: jest.fn().mockResolvedValue({ id: 'ev-1' }),
    };
    const controller = new AdminEventosController(svc as unknown as EventosService);
    await controller.listar({ id: 'a-1', role: 'ADMIN' } as never);
    expect(svc.listarAdmin).toHaveBeenCalledWith(undefined);
    await controller.listar({ id: 'g-1', role: 'GESTOR_MODALIDADE' } as never);
    expect(svc.listarAdmin).toHaveBeenCalledWith('g-1');
    await controller.editar('ev-1', { nome: 'X' });
    const arquivo = { buffer: Buffer.from('a') };
    await controller.trocarImagem('ev-1', { descricao: 'Foto' }, arquivo);
    expect(svc.editar).toHaveBeenCalledWith('ev-1', { nome: 'X' });
    expect(svc.trocarImagem).toHaveBeenCalledWith('ev-1', arquivo, 'Foto');
  });
});
