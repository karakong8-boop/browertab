import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as cheerio from 'cheerio';
import { authenticateToken } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';

export const websiteInfoRoutes = Router();

// 网站信息请求验证模式
const websiteInfoSchema = z.object({
  url: z.string().url('请输入有效的URL')
});

// 网站信息响应接口
interface WebsiteInfo {
  url: string;
  title?: string;
  description?: string;
  favicon?: string;
  success: boolean;
  error?: string;
}

// 所有网站信息路由都需要认证
websiteInfoRoutes.use(authenticateToken);

/**
 * 获取网站信息
 * POST /api/website-info
 */
websiteInfoRoutes.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(createError('用户信息不存在', 401));
    }

    // 验证输入数据
    const validatedData = websiteInfoSchema.parse(req.body);
    const { url } = validatedData;

    // 获取网站信息
    const websiteInfo = await fetchWebsiteInfo(url);

    res.json({
      message: '网站信息获取成功',
      websiteInfo
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return next(createError('输入数据验证失败', 400));
    }
    next(error);
  }
});

/**
 * 获取网站信息的核心函数
 */
async function fetchWebsiteInfo(url: string): Promise<WebsiteInfo> {
  const result: WebsiteInfo = {
    url,
    success: false
  };

  try {
    // 确保URL格式正确
    const urlObj = new URL(url);
    
    // 设置请求头模拟浏览器
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1'
    };

    // 发送HTTP请求获取网页内容
    const response = await fetch(url, {
      method: 'GET',
      headers,
      redirect: 'follow',
      signal: AbortSignal.timeout(10000) // 10秒超时
    });

    if (!response.ok) {
      result.error = `HTTP错误: ${response.status} ${response.statusText}`;
      return result;
    }

    // 检查内容类型
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) {
      result.error = '不是HTML页面';
      return result;
    }

    // 获取HTML内容
    const html = await response.text();
    
    // 使用cheerio解析HTML
    const $ = cheerio.load(html);

    // 提取标题
    result.title = extractTitle($);

    // 提取描述
    result.description = extractDescription($);

    // 提取网站图标
    result.favicon = extractFavicon($, urlObj);

    result.success = true;
    return result;

  } catch (error) {
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        result.error = '请求超时';
      } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
        result.error = '网络连接失败';
      } else {
        result.error = `获取失败: ${error.message}`;
      }
    } else {
      result.error = '未知错误';
    }
    return result;
  }
}

/**
 * 提取网页标题
 */
function extractTitle($: cheerio.Root): string | undefined {
  // 优先级顺序：og:title -> twitter:title -> title标签
  let title: string | undefined;

  // 尝试获取Open Graph标题
  title = $('meta[property="og:title"]').attr('content');
  if (title && title.trim()) {
    return title.trim();
  }

  // 尝试获取Twitter标题
  title = $('meta[name="twitter:title"]').attr('content');
  if (title && title.trim()) {
    return title.trim();
  }

  // 获取页面标题
  title = $('title').text();
  if (title && title.trim()) {
    return title.trim();
  }

  // 尝试获取h1标签
  title = $('h1').first().text();
  if (title && title.trim()) {
    return title.trim();
  }

  return undefined;
}

/**
 * 提取网页描述
 */
function extractDescription($: cheerio.Root): string | undefined {
  // 优先级顺序：og:description -> twitter:description -> meta description
  let description: string | undefined;

  // 尝试获取Open Graph描述
  description = $('meta[property="og:description"]').attr('content');
  if (description && description.trim()) {
    return description.trim();
  }

  // 尝试获取Twitter描述
  description = $('meta[name="twitter:description"]').attr('content');
  if (description && description.trim()) {
    return description.trim();
  }

  // 获取meta描述
  description = $('meta[name="description"]').attr('content');
  if (description && description.trim()) {
    return description.trim();
  }

  // 尝试获取第一个段落文本
  description = $('p').first().text();
  if (description && description.trim() && description.length > 20) {
    return description.trim().substring(0, 500); // 限制长度
  }

  return undefined;
}

/**
 * 提取网站图标
 */
function extractFavicon($: cheerio.Root, urlObj: URL): string | undefined {
  let favicon: string | undefined;

  // 优先级顺序：apple-touch-icon -> icon -> shortcut icon -> /favicon.ico
  
  // 尝试获取Apple Touch图标
  favicon = $('link[rel="apple-touch-icon"]').attr('href') || 
            $('link[rel="apple-touch-icon-precomposed"]').attr('href');
  if (favicon) {
    return resolveUrl(favicon, urlObj);
  }

  // 尝试获取标准图标
  favicon = $('link[rel="icon"]').attr('href');
  if (favicon) {
    return resolveUrl(favicon, urlObj);
  }

  // 尝试获取shortcut图标
  favicon = $('link[rel="shortcut icon"]').attr('href');
  if (favicon) {
    return resolveUrl(favicon, urlObj);
  }

  // 默认尝试/favicon.ico
  const defaultFavicon = `${urlObj.protocol}//${urlObj.host}/favicon.ico`;
  return defaultFavicon;
}

/**
 * 解析相对URL为绝对URL
 */
function resolveUrl(href: string, baseUrl: URL): string {
  try {
    // 如果已经是绝对URL，直接返回
    if (href.startsWith('http://') || href.startsWith('https://')) {
      return href;
    }

    // 如果是协议相对URL
    if (href.startsWith('//')) {
      return `${baseUrl.protocol}${href}`;
    }

    // 如果是绝对路径
    if (href.startsWith('/')) {
      return `${baseUrl.protocol}//${baseUrl.host}${href}`;
    }

    // 相对路径
    return new URL(href, baseUrl.href).href;
  } catch (error) {
    // 如果解析失败，返回原始href
    return href;
  }
}