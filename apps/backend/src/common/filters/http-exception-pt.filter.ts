import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import type { ErroInterno } from '../alertas/alerta-erro.service';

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

/** Troca ids, números e códigos longos por `:id`, para a rota que vai no alerta não carregar token. */
function rotaSemSegredo(req: Request): string {
  const doCodigo = (req.route as { path?: unknown } | undefined)?.path;
  if (typeof doCodigo === 'string') return doCodigo;
  return (req.originalUrl ?? req.url ?? '')
    .split('?')[0]
    .split('/')
    .map((p) => (/^\d+$/.test(p) || /^[0-9a-zA-Z_-]{20,}$/.test(p) ? ':id' : p))
    .join('/');
}

/**
 * Padroniza as respostas de erro em português. Erro que ninguém previu vira um 500 genérico (sem vazar a mensagem) e,
 * como os de status 5xx, é entregue a `aoErroInterno` para o alerta por e-mail.
 */
@Catch()
export class HttpExceptionPtFilter implements ExceptionFilter {
  private readonly logger = new Logger('Erro');

  constructor(private readonly aoErroInterno?: (erro: ErroInterno) => void) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (!(exception instanceof HttpException)) {
      this.erroInterno(exception, host);
      response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
        message: 'Erro interno do servidor.',
        error: NOMES_STATUS_PT[HttpStatus.INTERNAL_SERVER_ERROR],
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      });
      return;
    }
    const status = exception.getStatus();
    if (status >= 500) this.erroInterno(exception, host);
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

  private erroInterno(exception: unknown, host: ArgumentsHost): void {
    const erro = exception instanceof Error ? exception : new Error(String(exception));
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    this.logger.error(erro.message, erro.stack);
    if (!this.aoErroInterno) return;
    try {
      const req = host.switchToHttp().getRequest<Request>();
      this.aoErroInterno({ metodo: req.method, rota: rotaSemSegredo(req), status, mensagem: erro.message, stack: erro.stack });
    } catch {
      // O aviso nunca atrapalha a resposta.
    }
  }
}
