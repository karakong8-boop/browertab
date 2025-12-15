import { Router, Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { registerSchema, loginSchema } from '../lib/validation';
import { generateToken, hashPassword, verifyPassword } from '../lib/auth';
import { authenticateToken } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

// 使用真实的Prisma客户端
const prisma = new PrismaClient();
export const authRoutes = Router();

/**
 * 用户注册
 * POST /api/auth/register
 */
authRoutes.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    // 验证输入数据
    const validatedData = registerSchema.parse(req.body);
    const { email, password, name } = validatedData;

    // 检查用户是否已存在
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return next(createError('该邮箱已被注册', 400));
    }

    // 哈希密码
    const hashedPassword = await hashPassword(password);

    // 创建用户
    const user = await prisma.user.create({
      data: {
        email,
        name,
        password: hashedPassword,
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        createdAt: true,
        updatedAt: true,
      }
    });

    // 生成JWT token
    const token = generateToken({
      userId: user.id,
      email: user.email,
    });

    res.status(201).json({
      message: '注册成功',
      user,
      token,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return next(createError('输入数据验证失败', 400));
    }
    next(error);
  }
});

/**
 * 用户登录
 * POST /api/auth/login
 */
authRoutes.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    // 验证输入数据
    const validatedData = loginSchema.parse(req.body);
    const { email, password } = validatedData;

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return next(createError('邮箱或密码错误', 401));
    }

    // 验证密码
    const isPasswordValid = await verifyPassword(password, user.password);
    if (!isPasswordValid) {
      return next(createError('邮箱或密码错误', 401));
    }

    // 生成JWT token
    const token = generateToken({
      userId: user.id,
      email: user.email,
    });

    // 返回用户信息（不包含密码）
    const { password: _, ...userWithoutPassword } = user;

    res.json({
      message: '登录成功',
      user: userWithoutPassword,
      token,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return next(createError('输入数据验证失败', 400));
    }
    next(error);
  }
});

/**
 * 获取当前用户信息
 * GET /api/auth/me
 */
authRoutes.get('/me', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        createdAt: true,
        updatedAt: true,
      }
    });

    if (!user) {
      return next(createError('用户不存在', 404));
    }

    res.json({
      user
    });
  } catch (error) {
    next(error);
  }
});

/**
 * 用户登出
 * POST /api/auth/logout
 */
authRoutes.post('/logout', authenticateToken, (req: Request, res: Response) => {
  // JWT是无状态的，登出主要在客户端处理（删除token）
  // 这里只是提供一个端点让客户端调用
  res.json({
    message: '登出成功'
  });
});