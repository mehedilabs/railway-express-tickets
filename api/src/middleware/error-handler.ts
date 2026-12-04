import type { NextFunction, Request, Response } from 'express';

import { HttpError, sendProblem } from '../lib/problem.ts';

export function notFoundHandler(_req: Request, res: Response) {
  sendProblem(
    res,
    404,
    'RESOURCE_NOT_FOUND',
    'That resource could not be found.',
  );
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (res.headersSent) {
    return;
  }

  if (error instanceof HttpError) {
    sendProblem(res, error.status, error.code, error.message);
    return;
  }

  if (error instanceof SyntaxError && 'body' in error) {
    sendProblem(
      res,
      400,
      'MALFORMED_REQUEST',
      'The request body is not valid JSON.',
    );
    return;
  }

  console.error('[api] Unhandled error', {
    name: error instanceof Error ? error.name : 'UnknownError',
  });

  sendProblem(
    res,
    500,
    'INTERNAL_ERROR',
    'Something went wrong. Please try again.',
  );
}
