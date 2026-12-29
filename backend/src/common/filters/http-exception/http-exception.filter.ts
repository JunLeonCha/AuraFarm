import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response, Request } from 'express';
import { DomainError } from '../../../domain/commerce.js';
import { Prisma } from '../../../generated/prisma/client.js';
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    let statusCode = 500;
    let code = 'INTERNAL_ERROR';
    let message: string | string[] = 'Une erreur interne est survenue';
    if (exception instanceof DomainError) {
      statusCode = exception.statusCode;
      code = exception.code;
      message = exception.message;
    } else if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const body = exception.getResponse();
      message =
        typeof body === 'string'
          ? body
          : (body as { message: string | string[] }).message;
      code =
        (
          {
            400: 'VALIDATION_ERROR',
            401: 'UNAUTHORIZED',
            403: 'FORBIDDEN',
            404: 'NOT_FOUND',
            409: 'CONFLICT',
            429: 'RATE_LIMITED',
            503: 'SERVICE_UNAVAILABLE',
          } as Record<number, string>
        )[statusCode] ?? 'HTTP_ERROR';
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      statusCode =
        exception.code === 'P2002' || exception.code === 'P2034'
          ? 409
          : exception.code === 'P2025'
            ? 404
            : 400;
      code =
        exception.code === 'P2002'
          ? 'ALREADY_EXISTS'
          : exception.code === 'P2025'
            ? 'NOT_FOUND'
            : 'DATA_CONFLICT';
      message =
        statusCode === 409
          ? 'La ressource existe déjà ou a été modifiée simultanément'
          : 'La requête ne peut pas être traitée';
    }
    if (statusCode >= 500)
      this.logger.error(
        JSON.stringify({
          code,
          statusCode,
          requestId: response.getHeader('x-request-id'),
          path: request.path,
          error: exception instanceof Error ? exception.name : 'unknown',
        }),
      );
    response.status(statusCode).json({ statusCode, code, message });
  }
}
