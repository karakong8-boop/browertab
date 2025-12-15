import { Router, Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { categorySchema, subcategorySchema } from '../lib/validation';
import { authenticateToken } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

// 使用真实的Prisma客户端
const prisma = new PrismaClient();
export const categoryRoutes = Router();

// 所有分类路由都需要认证
categoryRoutes.use(authenticateToken);

/**
 * 获取用户的所有分类
 * GET /api/categories
 */
categoryRoutes.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    // 获取用户的所有分类，包含子分类和书签
    const categories = await prisma.category.findMany({
      where: { userId: req.user.userId },
      include: {
        subcategories: {
          include: {
            bookmarks: {
              orderBy: { order: 'asc' }
            }
          },
          orderBy: { order: 'asc' }
        }
      },
      orderBy: { order: 'asc' }
    });

    res.json({
      message: '获取分类成功',
      categories
    });
  } catch (error) {
    next(error);
  }
});

/**
 * 创建新分类
 * POST /api/categories
 */
categoryRoutes.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    // 验证输入数据
    const validatedData = categorySchema.parse(req.body);
    const { name, icon, color, order } = validatedData;

    // 检查同名分类是否已存在
    const existingCategory = await prisma.category.findFirst({
      where: {
        userId: req.user.userId,
        name: name
      }
    });

    if (existingCategory) {
      return next(createError('同名分类已存在', 400));
    }

    // 创建分类
    const category = await prisma.category.create({
      data: {
        name,
        icon,
        color,
        order,
        userId: req.user.userId,
      },
      include: {
        subcategories: {
          include: {
            bookmarks: {
              orderBy: { order: 'asc' }
            }
          },
          orderBy: { order: 'asc' }
        }
      }
    });

    res.status(201).json({
      message: '分类创建成功',
      category
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return next(createError('输入数据验证失败', 400));
    }
    next(error);
  }
});

/**
 * 更新分类
 * PUT /api/categories/:id
 */
categoryRoutes.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    const categoryId = req.params.id;

    // 验证输入数据
    const validatedData = categorySchema.parse(req.body);
    const { name, icon, color, order } = validatedData;

    // 检查分类是否存在且属于当前用户
    const existingCategory = await prisma.category.findFirst({
      where: {
        id: categoryId,
        userId: req.user.userId
      }
    });

    if (!existingCategory) {
      return next(createError('分类不存在或无权限访问', 404));
    }

    // 检查同名分类是否已存在（排除当前分类）
    const duplicateCategory = await prisma.category.findFirst({
      where: {
        userId: req.user.userId,
        name: name,
        id: { not: categoryId }
      }
    });

    if (duplicateCategory) {
      return next(createError('同名分类已存在', 400));
    }

    // 更新分类
    const updatedCategory = await prisma.category.update({
      where: { id: categoryId },
      data: {
        name,
        icon,
        color,
        order,
      },
      include: {
        subcategories: {
          include: {
            bookmarks: {
              orderBy: { order: 'asc' }
            }
          },
          orderBy: { order: 'asc' }
        }
      }
    });

    res.json({
      message: '分类更新成功',
      category: updatedCategory
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return next(createError('输入数据验证失败', 400));
    }
    next(error);
  }
});

/**
 * 删除分类
 * DELETE /api/categories/:id
 */
categoryRoutes.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    const categoryId = req.params.id;

    // 检查分类是否存在且属于当前用户
    const existingCategory = await prisma.category.findFirst({
      where: {
        id: categoryId,
        userId: req.user.userId
      },
      include: {
        subcategories: {
          include: {
            _count: {
              select: { bookmarks: true }
            }
          }
        }
      }
    });

    if (!existingCategory) {
      return next(createError('分类不存在或无权限访问', 404));
    }

    // 计算将被删除的书签总数
    const totalBookmarks = existingCategory.subcategories.reduce(
      (sum, sub) => sum + sub._count.bookmarks, 0
    );

    // 删除分类（级联删除子分类和书签）
    await prisma.category.delete({
      where: { id: categoryId }
    });

    res.json({
      message: '分类删除成功',
      deletedCategory: {
        id: categoryId,
        name: existingCategory.name,
        subcategoriesCount: existingCategory.subcategories.length,
        bookmarksCount: totalBookmarks
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * 创建子分类
 * POST /api/categories/:id/subcategories
 */
categoryRoutes.post('/:id/subcategories', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    const categoryId = req.params.id;

    // 验证输入数据
    const validatedData = subcategorySchema.parse(req.body);
    const { name, order } = validatedData;

    // 检查分类是否存在且属于当前用户
    const existingCategory = await prisma.category.findFirst({
      where: {
        id: categoryId,
        userId: req.user.userId
      }
    });

    if (!existingCategory) {
      return next(createError('分类不存在或无权限访问', 404));
    }

    // 检查同名子分类是否已存在
    const existingSubcategory = await prisma.subcategory.findFirst({
      where: {
        categoryId: categoryId,
        name: name
      }
    });

    if (existingSubcategory) {
      return next(createError('同名子分类已存在', 400));
    }

    // 创建子分类
    const subcategory = await prisma.subcategory.create({
      data: {
        name,
        order,
        categoryId: categoryId,
      },
      include: {
        bookmarks: {
          orderBy: { order: 'asc' }
        }
      }
    });

    res.status(201).json({
      message: '子分类创建成功',
      subcategory
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return next(createError('输入数据验证失败', 400));
    }
    next(error);
  }
});

/**
 * 更新子分类
 * PUT /api/categories/:categoryId/subcategories/:subcategoryId
 */
categoryRoutes.put('/:categoryId/subcategories/:subcategoryId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    const { categoryId, subcategoryId } = req.params;

    // 验证输入数据
    const validatedData = subcategorySchema.parse(req.body);
    const { name, order } = validatedData;

    // 检查分类是否存在且属于当前用户
    const existingCategory = await prisma.category.findFirst({
      where: {
        id: categoryId,
        userId: req.user.userId
      }
    });

    if (!existingCategory) {
      return next(createError('分类不存在或无权限访问', 404));
    }

    // 检查子分类是否存在
    const existingSubcategory = await prisma.subcategory.findFirst({
      where: {
        id: subcategoryId,
        categoryId: categoryId
      }
    });

    if (!existingSubcategory) {
      return next(createError('子分类不存在', 404));
    }

    // 检查同名子分类是否已存在（排除当前子分类）
    const duplicateSubcategory = await prisma.subcategory.findFirst({
      where: {
        categoryId: categoryId,
        name: name,
        id: { not: subcategoryId }
      }
    });

    if (duplicateSubcategory) {
      return next(createError('同名子分类已存在', 400));
    }

    // 更新子分类
    const updatedSubcategory = await prisma.subcategory.update({
      where: { id: subcategoryId },
      data: {
        name,
        order,
      },
      include: {
        bookmarks: {
          orderBy: { order: 'asc' }
        }
      }
    });

    res.json({
      message: '子分类更新成功',
      subcategory: updatedSubcategory
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return next(createError('输入数据验证失败', 400));
    }
    next(error);
  }
});

/**
 * 删除子分类
 * DELETE /api/categories/:categoryId/subcategories/:subcategoryId
 */
categoryRoutes.delete('/:categoryId/subcategories/:subcategoryId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    const { categoryId, subcategoryId } = req.params;

    // 检查分类是否存在且属于当前用户
    const existingCategory = await prisma.category.findFirst({
      where: {
        id: categoryId,
        userId: req.user.userId
      }
    });

    if (!existingCategory) {
      return next(createError('分类不存在或无权限访问', 404));
    }

    // 检查子分类是否存在
    const existingSubcategory = await prisma.subcategory.findFirst({
      where: {
        id: subcategoryId,
        categoryId: categoryId
      },
      include: {
        _count: {
          select: { bookmarks: true }
        }
      }
    });

    if (!existingSubcategory) {
      return next(createError('子分类不存在', 404));
    }

    // 删除子分类（级联删除书签）
    await prisma.subcategory.delete({
      where: { id: subcategoryId }
    });

    res.json({
      message: '子分类删除成功',
      deletedSubcategory: {
        id: subcategoryId,
        name: existingSubcategory.name,
        bookmarksCount: existingSubcategory._count.bookmarks
      }
    });
  } catch (error) {
    next(error);
  }
});