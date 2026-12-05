
import type { NextFunction, Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { createRemoteJWKSet, jwtVerify } from 'jose';

import { env } from '../../config/env.ts';
import { sendProblem } from '../../lib/problem.ts';
import {
  isUserRole,
  normalizeUserRole,
  userCollection,
  type UserRole,
} from '../users/user.model.ts';
import type { AuthContext } from './auth.types.ts';

const jwks = createRemoteJWKSet(new URL(env.betterAuth.jwksUrl), {
  cacheMaxAge: 10 * 60 * 1000,
  cooldownDuration: 30_000,
});

const BEARER_PATTERN = /^Bearer\s+(.+)$/i;
const USER_ID_PATTERN = /^[a-f0-9]{24}$/i;

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const match = BEARER_PATTERN.exec(req.header('authorization') ?? '');
  const token = match?.[1]?.trim();

  if (!token) {
    sendProblem(res, 401, 'UNAUTHENTICATED', 'Sign in to continue.');
    return;
  }

  let auth: AuthContext;

  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: env.betterAuth.issuer,
      audience: env.betterAuth.audience,
      clockTolerance: 5,
    });

    const userId = typeof payload.sub === 'string' ? payload.sub : undefined;
    const role = payload.role;

    if (
      !userId ||
      !USER_ID_PATTERN.test(userId) ||
      !isUserRole(role)
    ) {
      throw new Error('The token does not contain a valid subject and role.');
    }

    auth = { userId, role };
  } catch {
    sendProblem(
      res,
      401,
      'TOKEN_INVALID',
      'Your session is invalid or has expired.',
    );
    return;
  }

  req.auth = auth;
  next();
}

export function requireRole(...requiredRoles: UserRole[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) {
      sendProblem(res, 401, 'UNAUTHENTICATED', 'Sign in to continue.');
      return;
    }

    try {
      const user = await userCollection.findOne(
        { _id: new ObjectId(req.auth.userId) },
        { projection: { role: 1 } },
      );

      if (!user) {
        sendProblem(
          res,
          401,
          'UNAUTHENTICATED',
          'Your account could not be verified.',
        );
        return;
      }

      const currentRole = normalizeUserRole(user.role);

      // Keep the request's auth context in sync with the database so
      // downstream ownership checks use the authoritative role, not the
      // possibly stale role carried by the JWT.
      req.auth.role = currentRole;

      if (!requiredRoles.includes(currentRole)) {
        sendProblem(
          res,
          403,
          'FORBIDDEN',
          'You do not have permission to do that.',
        );
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
