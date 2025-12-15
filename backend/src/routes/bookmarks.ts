import { Router, Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { bookmarkSchema, bookmarkUpdateSchema } from '../lib/validation';
import { authenticateToken } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

// 使用真实的Prisma客户端
const prisma = new PrismaClient();
export const bookmarkRoutes = Router();

// 所有书签路由都需要认证
bookmarkRoutes.use(authenticateToken);

/**
 * 获取用户的所有书签
 * GET /api/bookmarks
 */
bookmarkRoutes.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    const { subcategoryId } = req.query;

    // 构建查询条件
    let whereClause: any = {};

    if (subcategoryId) {
      // 如果指定了子分类ID，先验证该子分类是否属于当前用户
      const subcategory = await prisma.subcategory.findFirst({
        where: {
          id: subcategoryId as string,
          category: {
            userId: req.user.userId
          }
        }
      });

      if (!subcategory) {
        return next(createError('子分类不存在或无权限访问', 404));
      }

      whereClause.subcategoryId = subcategoryId as string;
    } else {
      // 获取用户所有书签，通过子分类关联到用户
      whereClause.subcategory = {
        category: {
          userId: req.user.userId
        }
      };
    }

    // 获取书签
    const bookmarks = await prisma.bookmark.findMany({
      where: whereClause,
      include: {
        subcategory: {
          include: {
            category: {
              select: {
                id: true,
                name: true,
                userId: true
              }
            }
          }
        }
      },
      orderBy: { order: 'asc' }
    });

    // 格式化书签数据
    const formattedBookmarks = bookmarks.map(bookmark => ({
      ...bookmark,
      tags: [] // 暂时返回空标签数组
    }));

    res.json({
      message: '获取书签成功',
      bookmarks: formattedBookmarks
    });
  } catch (error) {
    next(error);
  }
});

/**
 * 创建新书签
 * POST /api/bookmarks
 */
bookmarkRoutes.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    // 验证输入数据
    const validatedData = bookmarkSchema.parse(req.body);
    const { title, url, description, favicon, subcategoryId, order, tagIds } = validatedData;

    // 验证子分类是否存在且属于当前用户
    const subcategory = await prisma.subcategory.findFirst({
      where: {
        id: subcategoryId,
        category: {
          userId: req.user.userId
        }
      },
      include: {
        category: true
      }
    });

    if (!subcategory) {
      return next(createError('子分类不存在或无权限访问', 404));
    }

    // 检查同一子分类下是否已存在相同URL的书签
    const existingBookmark = await prisma.bookmark.findFirst({
      where: {
        subcategoryId: subcategoryId,
        url: url
      }
    });

    if (existingBookmark) {
      return next(createError('该子分类下已存在相同URL的书签', 400));
    }

    // 暂时跳过标签验证，专注于修复拖拽功能
    // TODO: 重新启用标签功能时需要修复Prisma类型问题

    // 创建书签
    const bookmark = await prisma.bookmark.create({
      data: {
        title,
        url,
        description,
        favicon,
        subcategoryId,
        order
      },
      include: {
        subcategory: {
          include: {
            category: {
              select: {
                id: true,
                name: true,
                userId: true
              }
            }
          }
        }
      }
    });

    // 格式化返回数据
    const formattedBookmark = {
      ...bookmark,
      tags: [] // 暂时返回空标签数组
    };

    res.status(201).json({
      message: '书签创建成功',
      bookmark: formattedBookmark
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return next(createError('输入数据验证失败', 400));
    }
    next(error);
  }
});

/**
 * 更新书签
 * PUT /api/bookmarks/:id
 */
bookmarkRoutes.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    const bookmarkId = req.params.id;

    // 验证输入数据
    const validatedData = bookmarkUpdateSchema.parse(req.body);
    const { title, url, description, favicon, subcategoryId, order, tagIds } = validatedData;

    // 检查书签是否存在且属于当前用户
    const existingBookmark = await prisma.bookmark.findFirst({
      where: {
        id: bookmarkId,
        subcategory: {
          category: {
            userId: req.user.userId
          }
        }
      },
      include: {
        subcategory: {
          include: {
            category: true
          }
        }
      }
    });

    if (!existingBookmark) {
      return next(createError('书签不存在或无权限访问', 404));
    }

    // 如果要更改子分类，验证新的子分类是否属于当前用户
    if (subcategoryId && subcategoryId !== existingBookmark.subcategoryId) {
      const newSubcategory = await prisma.subcategory.findFirst({
        where: {
          id: subcategoryId,
          category: {
            userId: req.user.userId
          }
        }
      });

      if (!newSubcategory) {
        return next(createError('目标子分类不存在或无权限访问', 404));
      }
    }

    // 检查同一子分类下是否已存在相同URL的书签（排除当前书签）
    if (url && subcategoryId) {
      const duplicateBookmark = await prisma.bookmark.findFirst({
        where: {
          subcategoryId: subcategoryId,
          url: url,
          id: { not: bookmarkId }
        }
      });

      if (duplicateBookmark) {
        return next(createError('该子分类下已存在相同URL的书签', 400));
      }
    }

    // 暂时跳过标签验证，专注于修复拖拽功能
    // TODO: 重新启用标签功能时需要修复Prisma类型问题

    // 使用事务更新书签和标签关联
    const updatedBookmark = await prisma.$transaction(async (tx) => {
      // 构建更新数据对象，只包含提供的字段
      const updateData: any = {};
      if (title !== undefined) updateData.title = title;
      if (url !== undefined) updateData.url = url;
      if (description !== undefined) updateData.description = description;
      if (favicon !== undefined) updateData.favicon = favicon;
      if (subcategoryId !== undefined) updateData.subcategoryId = subcategoryId;
      if (order !== undefined) updateData.order = order;

      // 更新书签基本信息
      const bookmark = await tx.bookmark.update({
        where: { id: bookmarkId },
        data: updateData
      });

      // 返回完整的书签信息
      return await tx.bookmark.findUnique({
        where: { id: bookmarkId },
        include: {
          subcategory: {
            include: {
              category: {
                select: {
                  id: true,
                  name: true,
                  userId: true
                }
              }
            }
          }
        }
      });
    });

    // 格式化返回数据
    const formattedBookmark = {
      ...updatedBookmark,
      tags: [] // 暂时返回空标签数组
    };

    res.json({
      message: '书签更新成功',
      bookmark: formattedBookmark
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return next(createError('输入数据验证失败', 400));
    }
    next(error);
  }
});

/**
 * 删除书签
 * DELETE /api/bookmarks/:id
 */
bookmarkRoutes.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    const bookmarkId = req.params.id;

    // 检查书签是否存在且属于当前用户
    const existingBookmark = await prisma.bookmark.findFirst({
      where: {
        id: bookmarkId,
        subcategory: {
          category: {
            userId: req.user.userId
          }
        }
      },
      include: {
        subcategory: {
          include: {
            category: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      }
    });

    if (!existingBookmark) {
      return next(createError('书签不存在或无权限访问', 404));
    }

    // 删除书签
    await prisma.bookmark.delete({
      where: { id: bookmarkId }
    });

    res.json({
      message: '书签删除成功',
      deletedBookmark: {
        id: bookmarkId,
        title: existingBookmark.title,
        url: existingBookmark.url,
        subcategoryName: existingBookmark.subcategory.name,
        categoryName: existingBookmark.subcategory.category.name
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * 搜索书签
 * GET /api/bookmarks/search
 */
bookmarkRoutes.get('/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    const { q: query, limit = '50', offset = '0' } = req.query;

    if (!query || typeof query !== 'string') {
      return next(createError('搜索关键词不能为空', 400));
    }

    // 验证搜索关键词长度
    if (query.trim().length < 1) {
      return next(createError('搜索关键词不能为空', 400));
    }

    if (query.trim().length > 200) {
      return next(createError('搜索关键词过长', 400));
    }

    const searchLimit = Math.min(parseInt(limit as string) || 50, 100); // 最大限制100条
    const searchOffset = Math.max(parseInt(offset as string) || 0, 0); // 确保offset不为负数

    // 验证分页参数
    if (searchLimit < 1) {
      return next(createError('分页限制必须大于0', 400));
    }

    // 使用PostgreSQL全文搜索
    // 将查询词分割为单词，支持多词搜索
    const searchTerms = query.trim().split(/\s+/).filter(term => term.length > 0);
    
    const bookmarks = await prisma.bookmark.findMany({
      where: {
        subcategory: {
          category: {
            userId: req.user.userId
          }
        },
        AND: searchTerms.map(term => ({
          OR: [
            {
              title: {
                contains: term,
                mode: 'insensitive'
              }
            },
            {
              description: {
                contains: term,
                mode: 'insensitive'
              }
            },
            {
              url: {
                contains: term,
                mode: 'insensitive'
              }
            }
          ]
        }))
      },
      include: {
        subcategory: {
          include: {
            category: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      },
      orderBy: [
        { order: 'asc' },
        { createdAt: 'desc' }
      ],
      take: searchLimit,
      skip: searchOffset
    });

    // 获取总数用于分页
    const totalCount = await prisma.bookmark.count({
      where: {
        subcategory: {
          category: {
            userId: req.user.userId
          }
        },
        AND: searchTerms.map(term => ({
          OR: [
            {
              title: {
                contains: term,
                mode: 'insensitive'
              }
            },
            {
              description: {
                contains: term,
                mode: 'insensitive'
              }
            },
            {
              url: {
                contains: term,
                mode: 'insensitive'
              }
            }
          ]
        }))
      }
    });

    // 格式化搜索结果
    const formattedBookmarks = bookmarks.map(bookmark => ({
      ...bookmark,
      tags: [] // 暂时返回空标签数组
    }));

    res.json({
      message: '搜索完成',
      query,
      bookmarks: formattedBookmarks,
      pagination: {
        total: totalCount,
        limit: searchLimit,
        offset: searchOffset,
        hasMore: searchOffset + searchLimit < totalCount
      }
    });
  } catch (error) {
    next(error);
  }
});