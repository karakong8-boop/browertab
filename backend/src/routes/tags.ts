import { Router } from 'express';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { authenticateToken } from '../middleware/auth';

const prisma = new PrismaClient();

const router = Router();

// 验证模式
const createTagSchema = z.object({
  name: z.string().min(1, '标签名称不能为空').max(50, '标签名称不能超过50个字符'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, '颜色格式无效').optional(),
});

const updateTagSchema = z.object({
  name: z.string().min(1, '标签名称不能为空').max(50, '标签名称不能超过50个字符').optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, '颜色格式无效').optional(),
});

// 获取用户的所有标签
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user!.userId;

    const tags = await prisma.tag.findMany({
      where: { userId },
      include: {
        _count: {
          select: { bookmarkTags: true }
        }
      },
      orderBy: { name: 'asc' }
    });

    res.json({
      success: true,
      tags: tags.map(tag => ({
        ...tag,
        bookmarkCount: tag._count.bookmarkTags
      }))
    });
  } catch (error) {
    console.error('获取标签失败:', error);
    res.status(500).json({
      success: false,
      error: '获取标签失败'
    });
  }
});

// 创建新标签
router.post('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const validatedData = createTagSchema.parse(req.body);

    // 检查标签名称是否已存在
    const existingTag = await prisma.tag.findFirst({
      where: {
        name: validatedData.name,
        userId
      }
    });

    if (existingTag) {
      return res.status(409).json({
        success: false,
        error: '标签名称已存在'
      });
    }

    const tag = await prisma.tag.create({
      data: {
        name: validatedData.name,
        color: validatedData.color || '#6366f1',
        userId
      }
    });

    res.status(201).json({
      success: true,
      tag
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: '输入数据无效',
        details: error.errors
      });
    }

    console.error('创建标签失败:', error);
    res.status(500).json({
      success: false,
      error: '创建标签失败'
    });
  }
});

// 更新标签
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const tagId = req.params.id;
    const validatedData = updateTagSchema.parse(req.body);

    // 检查标签是否存在且属于当前用户
    const existingTag = await prisma.tag.findFirst({
      where: {
        id: tagId,
        userId
      }
    });

    if (!existingTag) {
      return res.status(404).json({
        success: false,
        error: '标签不存在'
      });
    }

    // 如果更新名称，检查新名称是否已存在
    if (validatedData.name && validatedData.name !== existingTag.name) {
      const nameExists = await prisma.tag.findFirst({
        where: {
          name: validatedData.name,
          userId,
          id: { not: tagId }
        }
      });

      if (nameExists) {
        return res.status(409).json({
          success: false,
          error: '标签名称已存在'
        });
      }
    }

    const updatedTag = await prisma.tag.update({
      where: { id: tagId },
      data: validatedData
    });

    res.json({
      success: true,
      tag: updatedTag
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: '输入数据无效',
        details: error.errors
      });
    }

    console.error('更新标签失败:', error);
    res.status(500).json({
      success: false,
      error: '更新标签失败'
    });
  }
});

// 删除标签
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const tagId = req.params.id;

    // 检查标签是否存在且属于当前用户
    const existingTag = await prisma.tag.findFirst({
      where: {
        id: tagId,
        userId
      }
    });

    if (!existingTag) {
      return res.status(404).json({
        success: false,
        error: '标签不存在'
      });
    }

    // 删除标签（会自动删除相关的书签标签关联）
    await prisma.tag.delete({
      where: { id: tagId }
    });

    res.json({
      success: true,
      message: '标签删除成功'
    });
  } catch (error) {
    console.error('删除标签失败:', error);
    res.status(500).json({
      success: false,
      error: '删除标签失败'
    });
  }
});

export default router;