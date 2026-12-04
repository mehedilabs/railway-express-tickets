import type { Response } from 'express';

export class HttpError extends Error {
  readonly status: number;

  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

function titleFor(status: number): string {
  switch (status) {
    case 400:
      return 'Bad Request';
    case 401:
      return 'Unauthorized';
    case 403:
      return 'Forbidden';
    case 404:
      return 'Not Found';
    case 409:
      return 'Conflict';
    case 415:
      return 'Unsupported Media Type';
    case 500:
      return 'Internal Server Error';
    default:
      return 'Error';
  }
}

export function sendProblem(
  res: Response,
  status: number,
  code: string,
  detail: string,
) {
  res
    .status(status)
    .type('application/problem+json')
    .json({
      type: 'about:blank',
      title: titleFor(status),
      status,
      detail,
      code,
    });
}
