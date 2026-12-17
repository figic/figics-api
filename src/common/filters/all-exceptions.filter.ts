import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

interface ErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
  timestamp: string;
  path: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const body = this.toBody(exception, request.url);
    response.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown, path: string): ErrorBody {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const raw = exception.getResponse();
      let message: string | string[] = exception.message;
      let error = exception.name;
      if (typeof raw === 'string') {
        message = raw;
      } else if (typeof raw === 'object' && raw) {
        const record = raw as Record<string, unknown>;
        if (typeof record.message === 'string' || Array.isArray(record.message)) {
          message = record.message as string | string[];
        }
        if (typeof record.error === 'string') {
          error = record.error;
        }
      }
      return {
        statusCode: status,
        message,
        error,
        timestamp: new Date().toISOString(),
        path,
      };
    }

    const mongoCode = this.mongoCode(exception);
    if (mongoCode === 11000) {
      return {
        statusCode: HttpStatus.CONFLICT,
        message: 'A record with that unique value already exists',
        error: 'Conflict',
        timestamp: new Date().toISOString(),
        path,
      };
    }

    if (this.isCastError(exception)) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Invalid id',
        error: 'Bad Request',
        timestamp: new Date().toISOString(),
        path,
      };
    }

    this.logger.error(exception instanceof Error ? exception.stack : exception);
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message:
        process.env.NODE_ENV === 'production'
          ? 'Internal server error'
          : exception instanceof Error
            ? exception.message
            : 'Internal server error',
      error: 'Internal Server Error',
      timestamp: new Date().toISOString(),
      path,
    };
  }

  private mongoCode(exception: unknown): number | undefined {
    if (typeof exception === 'object' && exception && 'code' in exception) {
      const code = (exception as { code?: unknown }).code;
      return typeof code === 'number' ? code : undefined;
    }
    return undefined;
  }

  private isCastError(exception: unknown): boolean {
    return (
      typeof exception === 'object' &&
      exception !== null &&
      'name' in exception &&
      (exception as { name?: string }).name === 'CastError'
    );
  }
}
