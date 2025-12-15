import { Request, Response, NextFunction } from 'express';
import { verifyToken, JWTPayload } from '../lib/auth';
import { createError } from './errorHandler';

// 扩展Request接口以包含用户信息
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}

/**
 * 认证中间件 - 验证JWT token
 */
export function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return next(createError('需要访问令牌', 401));
  }

  try {
    const user = verifyToken(token);
    req.user = user;
    next();
  } catch (error) {
    return next(createError('无效的访问令牌', 403));
  }
}

/**
 * 可选认证中间件 - 如果有token则验证，没有则继续
 */
export function optionalAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token) {
    try {
      const user = verifyToken(token);
      req.user = user;
    } catch (error) {
      // 忽略无效token，继续处理请求
    }
  }

  next();
}