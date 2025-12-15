import { z } from 'zod';

// 用户注册验证模式
export const registerSchema = z.object({
  email: z.string().email('请输入有效的邮箱地址'),
  password: z.string().min(6, '密码至少需要6个字符'),
  name: z.string().min(1, '姓名不能为空').max(100, '姓名不能超过100个字符'),
});

// 用户登录验证模式
export const loginSchema = z.object({
  email: z.string().email('请输入有效的邮箱地址'),
  password: z.string().min(1, '密码不能为空'),
});

// 分类验证模式
export const categorySchema = z.object({
  name: z.string().min(1, '分类名称不能为空').max(100, '分类名称不能超过100个字符'),
  icon: z.string().min(1, '图标不能为空').max(50, '图标不能超过50个字符'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, '颜色必须是有效的十六进制颜色代码'),
  order: z.number().int().min(0, '排序值必须是非负整数'),
});

// 子分类验证模式
export const subcategorySchema = z.object({
  name: z.string().min(1, '子分类名称不能为空').max(100, '子分类名称不能超过100个字符'),
  order: z.number().int().min(0, '排序值必须是非负整数'),
});

// 书签验证模式
export const bookmarkSchema = z.object({
  title: z.string().min(1, '标题不能为空').max(200, '标题不能超过200个字符'),
  url: z.string().url('请输入有效的URL'),
  description: z.string().max(500, '描述不能超过500个字符').optional(),
  favicon: z.string().url('图标必须是有效的URL').optional(),
  subcategoryId: z.string().uuid('子分类ID必须是有效的UUID'),
  order: z.number().int().min(0, '排序值必须是非负整数'),
  tagIds: z.array(z.string().uuid('标签ID必须是有效的UUID')).optional(),
});

// 书签更新验证模式（部分更新）
export const bookmarkUpdateSchema = bookmarkSchema.partial();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type SubcategoryInput = z.infer<typeof subcategorySchema>;
export type BookmarkInput = z.infer<typeof bookmarkSchema>;
export type BookmarkUpdateInput = z.infer<typeof bookmarkUpdateSchema>;