import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
  PayloadTooLargeException,
  UnauthorizedException,
} from '@nestjs/common';
import { HttpExceptionPtFilter } from './http-exception-pt.filter';

describe('HttpExceptionPtFilter', () => {
  const filter = new HttpExceptionPtFilter();

  function executarFiltro(exception: HttpException) {
    const json = jest.fn((_payload: unknown) => undefined);
    const status = jest.fn((_code: number) => ({ json }));
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
      }),
    } as unknown as ArgumentsHost;

    filter.catch(exception, host);
    return { statusChamado: status.mock.calls[0][0], body: json.mock.calls[0][0] };
  }

  it('traduz mensagens padrão em inglês de 401, 403, 404, JSON inválido, 413 e 429', () => {
    expect(executarFiltro(new UnauthorizedException()).body).toEqual({
      message: 'Faça login para continuar.',
      error: 'Não autenticado',
      statusCode: 401,
    });

    expect(executarFiltro(new ForbiddenException('Forbidden resource')).body).toEqual({
      message: 'Você não tem permissão para acessar este recurso.',
      error: 'Acesso negado',
      statusCode: 403,
    });

    expect(
      executarFiltro(new NotFoundException('Cannot GET /api/inexistente')).body,
    ).toEqual({
      message: 'Rota não encontrada.',
      error: 'Não encontrado',
      statusCode: 404,
    });

    expect(
      executarFiltro(
        new BadRequestException('Unexpected token } in JSON at position 12'),
      ).body,
    ).toEqual({
      message: 'O corpo da requisição não é um JSON válido.',
      error: 'Requisição inválida',
      statusCode: 400,
    });

    expect(
      executarFiltro(new PayloadTooLargeException('request entity too large'))
        .body,
    ).toEqual({
      message: 'Os dados enviados excedem o tamanho máximo permitido.',
      error: 'Arquivo ou requisição acima do limite',
      statusCode: 413,
    });

    expect(
      executarFiltro(
        new HttpException(
          'ThrottlerException: Too Many Requests',
          HttpStatus.TOO_MANY_REQUESTS,
        ),
      ).body,
    ).toEqual({
      message:
        'Muitas tentativas seguidas. Aguarde um instante e tente novamente.',
      error: 'Muitas tentativas',
      statusCode: 429,
    });
  });

  it('preserva mensagens de domínio em português, listas de validação e campos extras de 409', () => {
    expect(
      executarFiltro(new NotFoundException('Inscrição não encontrada.')).body,
    ).toEqual({
      message: 'Inscrição não encontrada.',
      error: 'Não encontrado',
      statusCode: 404,
    });

    expect(
      executarFiltro(
        new BadRequestException([
          'Informe um e-mail válido.',
          'Senha é obrigatória.',
        ]),
      ).body,
    ).toEqual({
      message: ['Informe um e-mail válido.', 'Senha é obrigatória.'],
      error: 'Requisição inválida',
      statusCode: 400,
    });

    expect(
      executarFiltro(
        new ConflictException({
          code: 'FILA_ESPERA_PROMOCAO_PENDENTE',
          message: 'Confirme a promoção da fila de espera.',
          quantidadePromovida: 2,
        }),
      ).body,
    ).toEqual({
      code: 'FILA_ESPERA_PROMOCAO_PENDENTE',
      message: 'Confirme a promoção da fila de espera.',
      quantidadePromovida: 2,
      error: 'Conflito',
      statusCode: 409,
    });
  });
});

describe('HttpExceptionPtFilter: erros internos', () => {
  function executar(exception: unknown, aoErroInterno?: jest.Mock) {
    const filter = new HttpExceptionPtFilter(aoErroInterno);
    const json = jest.fn();
    const status = jest.fn((_codigo: number) => ({ json }));
    const req = { method: 'POST', route: { path: '/api/inscricoes/:id/cancelar' }, originalUrl: '/api/inscricoes/abc/cancelar?x=1' };
    const host = { switchToHttp: () => ({ getResponse: () => ({ status }), getRequest: () => req }) } as unknown as ArgumentsHost;
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    filter.catch(exception, host);
    return { status: status.mock.calls[0][0], body: json.mock.calls[0][0] };
  }

  afterEach(() => jest.restoreAllMocks());

  it('erro que ninguém previu vira 500 genérico, sem vazar a mensagem, e avisa pela rota do código (sem ids na URL)', () => {
    const aviso = jest.fn();
    const { status, body } = executar(new Error('connect ECONNREFUSED 127.0.0.1:3306'), aviso);

    expect(status).toBe(500);
    expect(body).toEqual({ message: 'Erro interno do servidor.', error: 'Erro interno do servidor', statusCode: 500 });
    expect(aviso).toHaveBeenCalledWith({
      metodo: 'POST',
      rota: '/api/inscricoes/:id/cancelar',
      status: 500,
      mensagem: 'connect ECONNREFUSED 127.0.0.1:3306',
      stack: expect.stringContaining('Error: connect ECONNREFUSED'),
    });
  });

  it('exceção HTTP 5xx também avisa; as de 4xx (erro de quem usa) não', () => {
    const aviso = jest.fn();
    expect(executar(new InternalServerErrorException('Falha ao gravar'), aviso).status).toBe(500);
    expect(aviso).toHaveBeenCalledTimes(1);

    aviso.mockClear();
    executar(new NotFoundException('Inscrição não encontrada.'), aviso);
    executar(new UnauthorizedException(), aviso);
    expect(aviso).not.toHaveBeenCalled();
  });

  it('sem a rota do Express, usa o caminho trocando ids e códigos longos, para não mandar token por e-mail', () => {
    const aviso = jest.fn();
    const filter = new HttpExceptionPtFilter(aviso);
    const status = jest.fn((_codigo: number) => ({ json: jest.fn() }));
    const req = { method: 'GET', originalUrl: '/api/convites/9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08?x=1' };
    const host = { switchToHttp: () => ({ getResponse: () => ({ status }), getRequest: () => req }) } as unknown as ArgumentsHost;
    jest.spyOn(console, 'error').mockImplementation(() => undefined);

    filter.catch(new Error('x'), host);

    expect(aviso).toHaveBeenCalledWith(expect.objectContaining({ rota: '/api/convites/:id' }));
  });

  it('um erro no próprio aviso não atrapalha a resposta', () => {
    const aviso = jest.fn(() => {
      throw new Error('falha no alerta');
    });
    expect(executar(new Error('x'), aviso).status).toBe(500);
  });
});
