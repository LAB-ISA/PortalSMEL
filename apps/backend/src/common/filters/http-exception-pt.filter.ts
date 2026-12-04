import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

const NOMES_STATUS_PT: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Requisição inválida',
  [HttpStatus.UNAUTHORIZED]: 'Não autenticado',
  [HttpStatus.FORBIDDEN]: 'Acesso negado',
  [HttpStatus.NOT_FOUND]: 'Não encontrado',
  [HttpStatus.CONFLICT]: 'Conflito',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'Arquivo ou requisição acima do limite',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'Dados inválidos',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Muitas tentativas',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Erro interno do servidor',
};

function normalizarMensagemPt(
  status: number,
  mensagemBruta: string | string[] | undefined,
): string | string[] {
  if (Array.isArray(mensagemBruta)) {
    return mensagemBruta;
  }

  const texto = (mensagemBruta || '').trim();

  if (status === HttpStatus.UNAUTHORIZED && (!texto || texto === 'Unauthorized')) {
    return 'Faça login para continuar.';
  }

  if (status === HttpStatus.FORBIDDEN && (!texto || texto === 'Forbidden' || texto === 'Forbidden resource')) {
    return 'Você não tem permissão para acessar este recurso.';
  }

  if (
    status === HttpStatus.NOT_FOUND &&
    (!texto || texto === 'Not Found' || /^Cannot\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+/i.test(texto))
  ) {
    return 'Rota não encontrada.';
  }

  if (
    status === HttpStatus.BAD_REQUEST &&
    (/JSON/i.test(texto) && /Unexpected|Expected|position|token|Valid/i.test(texto))
  ) {
    return 'O corpo da requisição não é um JSON válido.';
  }

  if (
    status === HttpStatus.PAYLOAD_TOO_LARGE &&
    (!texto ||
      /request entity too large|Payload Too Large|File too large/i.test(texto))
  ) {
    return 'Os dados enviados excedem o tamanho máximo permitido.';
  }

  if (
    status === HttpStatus.TOO_MANY_REQUESTS &&
    (!texto || /ThrottlerException|Too Many Requests/i.test(texto))
  ) {
    return 'Muitas tentativas seguidas. Aguarde um instante e tente novamente.';
  }

  return texto || NOMES_STATUS_PT[status] || 'Não foi possível concluir a requisição.';
}

@Catch(HttpException)
export class HttpExceptionPtFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status = exception.getStatus();
    const raw = exception.getResponse();

    if (typeof raw === 'string') {
      response.status(status).json({
        message: normalizarMensagemPt(status, raw),
        error: NOMES_STATUS_PT[status] ?? 'Erro',
        statusCode: status,
      });
      return;
    }

    const body = raw as Record<string, unknown>;
    const mensagemOriginal = body.message as string | string[] | undefined;

    response.status(status).json({
      ...body,
      message: normalizarMensagemPt(status, mensagemOriginal),
      error:
        NOMES_STATUS_PT[status] ??
        (typeof body.error === 'string' ? body.error : 'Erro'),
      statusCode: status,
    });
  }
}
