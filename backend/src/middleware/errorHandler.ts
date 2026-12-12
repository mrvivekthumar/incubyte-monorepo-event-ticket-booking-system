import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/AppError.js';
import type { ErrorDetail } from '../errors/AppError.js';

interface ErrorPayload {
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
  };
}

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: ErrorDetail[],
): void {
  const payload: ErrorPayload = {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };

  res.status(status).json(payload);
}

function isMalformedJsonError(err: unknown): boolean {
  if (!(err instanceof SyntaxError)) {
    return false;
  }

  const syntaxErr = err as SyntaxError & { status?: number; type?: string };
  return syntaxErr.type === 'entity.parse.failed' || (syntaxErr.status === 400 && 'body' in err);
}

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, 'NOT_FOUND', 'Route not found'));
}

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof AppError) {
    sendError(res, err.status, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const details: ErrorDetail[] = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    sendError(res, 400, 'VALIDATION_ERROR', 'Validation failed', details);
    return;
  }

  if (isMalformedJsonError(err)) {
    sendError(res, 400, 'INVALID_JSON', 'Malformed JSON request body');
    return;
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }

  sendError(res, 500, 'INTERNAL_ERROR', 'Internal server error');
};
