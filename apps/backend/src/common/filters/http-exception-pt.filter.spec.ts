import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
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
