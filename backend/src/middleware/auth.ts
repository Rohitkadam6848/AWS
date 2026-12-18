import { NextFunction, Request, Response } from 'express';
import { dbStore } from '../db/localStore.js';
import { verifyJwt } from '../modules/auth/crypto.js';
import { AppError, generateId } from '../shared/utils.js';
import { User, UserRole } from '../types/domain.js';

export interface AuthenticatedRequest extends Request {
  requestId?: string;
  user?: User;
}

export function requestIdMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const reqId = (req.headers['x-request-id'] as string) || generateId('req');
  req.requestId = reqId;
  res.setHeader('X-Request-Id', reqId);
  next();
}

export function authenticate(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required'));
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyJwt(token);
  if (!payload) {
    return next(new AppError(401, 'INVALID_TOKEN', 'Invalid or expired authentication token'));
  }

  const user = dbStore.getState().users[payload.sub];
  if (!user || !user.isActive) {
    return next(new AppError(401, 'USER_INACTIVE', 'User account is inactive or not found'));
  }
  req.user = user;
  next();
}

export function optionalAuthenticate(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const payload = verifyJwt(authHeader.slice(7).trim());
  if (payload) {
    const user = dbStore.getState().users[payload.sub];
    if (user && user.isActive) {
      req.user = user;
    }
  }
  next();
}

export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, 'FORBIDDEN', `Role ${req.user.role} is not permitted for this operation`)
      );
    }
    next();
  };
}

export function requireApprovedPartner(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  if (!req.user) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
  if (req.user.role !== 'CUSTOMER' && req.user.role !== 'ADMIN' && req.user.verificationStatus !== 'APPROVED') {
    return next(
      new AppError(
        403,
        'PARTNER_NOT_VERIFIED',
        `Partner account verification status is ${req.user.verificationStatus}`
      )
    );
  }
  next();
}

export function errorHandler(
  err: unknown,
  req: AuthenticatedRequest,
  res: Response,
  _next: NextFunction
) {
  const requestId = req.requestId || 'unknown';
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
      meta: { requestId },
    });
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message,
    },
    meta: { requestId },
  });
}
