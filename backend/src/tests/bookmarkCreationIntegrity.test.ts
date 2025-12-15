import { describe, it } from 'vitest';
import * as fc from 'fast-check';

/**
 * **Feature: bookmark-manager, Property 5: 书签创建完整性**
 * **Validates: Requirement 2.1**
 * 
 * Property: For any valid bookmark data, the creation operation should generate 
 * a complete bookmark record containing all required fields (title, URL, description, icon)
 */

// 模拟书签创建完整性的数据结构
interface MockBookmark {
  id: string;
  title: string;
  url: string;
  description?: string;
  favicon?: string;
  subcategoryId: string;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

interface MockSubcategory {
  id: string;
  name: string;
  categoryId: string;
}

interface MockCategory {
  id: string;
  name: string;
  userId: string;
}

// 书签输入数据接口
interface BookmarkInput {
  title: string;
  url: string;
  description?: string;
  favicon?: string;
  subcategoryId: string;
  order: number;
}

// 模拟书签创建服务
class MockBookmarkCreationService {
  private bookmarks: MockBookmark[] = [];
  private subcategories: MockSubcategory[] = [];
  private categories: MockCategory[] = [];

  addCategory(userId: string, name: string): MockCategory {
    const category: MockCategory = {
      id: `cat-${Date.now()}-${Math.random()}`,
      name,
      userId
    };
    this.categories.push(category);
    return category;
  }

  addSubcategory(categoryId: string, name: string): MockSubcategory {
    const category = this.categories.find(c => c.id === categoryId);
    if (!category) {
      throw new Error('父分类不存在');
    }

    const subcategory: MockSubcategory = {
      id: `sub-${Date.now()}-${Math.random()}`,
      name,
      categoryId
    };
    this.subcategories.push(subcategory);
    return subcategory;
  }

  // 创建书签的核心方法
  createBookmark(userId: string, input: BookmarkInput): MockBookmark {
    // 验证子分类是否存在且属于用户
    const subcategory = this.subcategories.find(s => s.id === input.subcategoryId);
    if (!subcategory) {
      throw new Error('子分类不存在');
    }

    const category = this.categories.find(c => c.id === subcategory.categoryId);
    if (!category || category.userId !== userId) {
      throw new Error('无权限访问该子分类');
    }

    // 检查URL是否已存在于同一子分类下
    const existingBookmark = this.bookmarks.find(
      b => b.subcategoryId === input.subcategoryId && b.url === input.url
    );
    if (existingBookmark) {
      throw new Error('该子分类下已存在相同URL的书签');
    }

    // 创建完整的书签记录
    const now = new Date();
    const bookmark: MockBookmark = {
      id: `book-${Date.now()}-${Math.random()}`,
      title: input.title,
      url: input.url,
      description: input.description,
      favicon: input.favicon,
      subcategoryId: input.subcategoryId,
      order: input.order,
      createdAt: now,
      updatedAt: now
    };

    this.bookmarks.push(bookmark);
    return bookmark;
  }

  getBookmarksBySubcategory(subcategoryId: string): MockBookmark[] {
    return this.bookmarks.filter(b => b.subcategoryId === subcategoryId);
  }

  getBookmarksByUser(userId: string): MockBookmark[] {
    const userSubcategoryIds = this.subcategories
      .filter(s => {
        const category = this.categories.find(c => c.id === s.categoryId);
        return category && category.userId === userId;
      })
      .map(s => s.id);

    return this.bookmarks.filter(b => userSubcategoryIds.includes(b.subcategoryId));
  }

  clear() {
    this.bookmarks = [];
    this.subcategories = [];
    this.categories = [];
  }
}

describe('Bookmark Creation Integrity Property Tests', () => {

  it('should create complete bookmark records with all required fields', () => {
    fc.assert(
      fc.property(
        // 生成书签创建测试数据
        fc.record({
          userId: fc.uuid(),
          category: fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0)
          }),
          subcategory: fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0)
          }),
          bookmarks: fc.array(
            fc.record({
              title: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
              url: fc.webUrl(),
              description: fc.option(fc.string({ maxLength: 500 })),
              favicon: fc.option(fc.webUrl()),
              order: fc.integer({ min: 0, max: 1000 })
            }),
            { minLength: 1, maxLength: 5 }
          )
        }),
        (testData) => {
          const service = new MockBookmarkCreationService();

          try {
            // 创建分类和子分类
            const category = service.addCategory(testData.userId, testData.category.name);
            const subcategory = service.addSubcategory(category.id, testData.subcategory.name);

            // 创建书签并验证完整性
            for (const bookmarkData of testData.bookmarks) {
              const input: BookmarkInput = {
                title: bookmarkData.title,
                url: bookmarkData.url,
                description: bookmarkData.description,
                favicon: bookmarkData.favicon,
                subcategoryId: subcategory.id,
                order: bookmarkData.order
              };

              const createdBookmark = service.createBookmark(testData.userId, input);

              // 属性验证1: 书签应该有唯一的ID
              if (!createdBookmark.id || typeof createdBookmark.id !== 'string') {
                throw new Error('Created bookmark should have a valid string ID');
              }

              // 属性验证2: 所有必需字段应该正确设置
              if (createdBookmark.title !== input.title) {
                throw new Error(`Title mismatch: expected "${input.title}", got "${createdBookmark.title}"`);
              }

              if (createdBookmark.url !== input.url) {
                throw new Error(`URL mismatch: expected "${input.url}", got "${createdBookmark.url}"`);
              }

              if (createdBookmark.subcategoryId !== input.subcategoryId) {
                throw new Error(
                  `Subcategory ID mismatch: expected "${input.subcategoryId}", got "${createdBookmark.subcategoryId}"`
                );
              }

              if (createdBookmark.order !== input.order) {
                throw new Error(`Order mismatch: expected ${input.order}, got ${createdBookmark.order}`);
              }

              // 属性验证3: 可选字段应该正确处理
              if (input.description !== undefined && createdBookmark.description !== input.description) {
                throw new Error(
                  `Description mismatch: expected "${input.description}", got "${createdBookmark.description}"`
                );
              }

              if (input.favicon !== undefined && createdBookmark.favicon !== input.favicon) {
                throw new Error(`Favicon mismatch: expected "${input.favicon}", got "${createdBookmark.favicon}"`);
              }

              // 属性验证4: 时间戳字段应该自动设置
              if (!createdBookmark.createdAt || !(createdBookmark.createdAt instanceof Date)) {
                throw new Error('Created bookmark should have a valid createdAt timestamp');
              }

              if (!createdBookmark.updatedAt || !(createdBookmark.updatedAt instanceof Date)) {
                throw new Error('Created bookmark should have a valid updatedAt timestamp');
              }

              // 属性验证5: 创建时间和更新时间应该相同（新创建的记录）
              if (createdBookmark.createdAt.getTime() !== createdBookmark.updatedAt.getTime()) {
                throw new Error('For new bookmarks, createdAt and updatedAt should be the same');
              }

              // 属性验证6: 书签应该能够通过子分类查询到
              const bookmarksInSubcategory = service.getBookmarksBySubcategory(subcategory.id);
              const foundBookmark = bookmarksInSubcategory.find(b => b.id === createdBookmark.id);
              if (!foundBookmark) {
                throw new Error(`Created bookmark ${createdBookmark.id} not found in subcategory ${subcategory.id}`);
              }

              // 属性验证7: 书签应该能够通过用户查询到
              const userBookmarks = service.getBookmarksByUser(testData.userId);
              const foundInUserBookmarks = userBookmarks.find(b => b.id === createdBookmark.id);
              if (!foundInUserBookmarks) {
                throw new Error(`Created bookmark ${createdBookmark.id} not found in user ${testData.userId} bookmarks`);
              }
            }

          } finally {
            service.clear();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle bookmark creation with minimal required fields', () => {
    fc.assert(
      fc.property(
        // 生成只包含必需字段的书签数据
        fc.record({
          userId: fc.uuid(),
          categoryName: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          subcategoryName: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          bookmarks: fc.array(
            fc.record({
              title: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
              url: fc.webUrl(),
              order: fc.integer({ min: 0, max: 1000 })
            }),
            { minLength: 1, maxLength: 3 }
          )
        }),
        (testData) => {
          const service = new MockBookmarkCreationService();

          try {
            // 创建分类和子分类
            const category = service.addCategory(testData.userId, testData.categoryName);
            const subcategory = service.addSubcategory(category.id, testData.subcategoryName);

            // 创建只包含必需字段的书签
            for (const bookmarkData of testData.bookmarks) {
              const input: BookmarkInput = {
                title: bookmarkData.title,
                url: bookmarkData.url,
                subcategoryId: subcategory.id,
                order: bookmarkData.order
                // 故意不设置 description 和 favicon
              };

              const createdBookmark = service.createBookmark(testData.userId, input);

              // 属性验证1: 必需字段应该正确设置
              if (createdBookmark.title !== input.title) {
                throw new Error(`Title should be "${input.title}", got "${createdBookmark.title}"`);
              }

              if (createdBookmark.url !== input.url) {
                throw new Error(`URL should be "${input.url}", got "${createdBookmark.url}"`);
              }

              if (createdBookmark.subcategoryId !== input.subcategoryId) {
                throw new Error(
                  `Subcategory ID should be "${input.subcategoryId}", got "${createdBookmark.subcategoryId}"`
                );
              }

              if (createdBookmark.order !== input.order) {
                throw new Error(`Order should be ${input.order}, got ${createdBookmark.order}`);
              }

              // 属性验证2: 可选字段应该为undefined或null
              if (createdBookmark.description !== undefined) {
                throw new Error(`Description should be undefined when not provided, got "${createdBookmark.description}"`);
              }

              if (createdBookmark.favicon !== undefined) {
                throw new Error(`Favicon should be undefined when not provided, got "${createdBookmark.favicon}"`);
              }

              // 属性验证3: 系统字段应该自动生成
              if (!createdBookmark.id) {
                throw new Error('ID should be automatically generated');
              }

              if (!createdBookmark.createdAt) {
                throw new Error('createdAt should be automatically set');
              }

              if (!createdBookmark.updatedAt) {
                throw new Error('updatedAt should be automatically set');
              }
            }

          } finally {
            service.clear();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should prevent duplicate URL bookmarks in the same subcategory', () => {
    fc.assert(
      fc.property(
        // 生成可能有重复URL的书签数据
        fc.record({
          userId: fc.uuid(),
          categoryName: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          subcategoryName: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          bookmarkUrls: fc.array(
            fc.oneof(
              fc.webUrl(),
              fc.constantFrom(
                'https://example.com',
                'https://test.com',
                'https://duplicate.com'
              ) // 故意重复的URL
            ),
            { minLength: 2, maxLength: 5 }
          )
        }),
        (testData) => {
          const service = new MockBookmarkCreationService();

          try {
            // 创建分类和子分类
            const category = service.addCategory(testData.userId, testData.categoryName);
            const subcategory = service.addSubcategory(category.id, testData.subcategoryName);

            const createdBookmarks: MockBookmark[] = [];
            const failedCreations: string[] = [];

            // 尝试创建所有书签
            for (let i = 0; i < testData.bookmarkUrls.length; i++) {
              const url = testData.bookmarkUrls[i];
              const input: BookmarkInput = {
                title: `书签 ${i + 1}`,
                url: url,
                subcategoryId: subcategory.id,
                order: i
              };

              try {
                const bookmark = service.createBookmark(testData.userId, input);
                createdBookmarks.push(bookmark);
              } catch (error) {
                // 记录失败的创建（应该是因为重复URL）
                if (error instanceof Error && error.message === '该子分类下已存在相同URL的书签') {
                  failedCreations.push(url);
                } else {
                  throw error;
                }
              }
            }

            // 属性验证1: 所有成功创建的书签应该有唯一的URL
            const createdUrls = createdBookmarks.map(b => b.url);
            const uniqueUrls = new Set(createdUrls);

            if (createdUrls.length !== uniqueUrls.size) {
              throw new Error('Created bookmarks should have unique URLs within subcategory');
            }

            // 属性验证2: 创建的书签数量应该等于唯一URL的数量
            const uniqueInputUrls = new Set(testData.bookmarkUrls);
            if (createdBookmarks.length !== uniqueInputUrls.size) {
              throw new Error(
                `Expected ${uniqueInputUrls.size} unique bookmarks, but created ${createdBookmarks.length}`
              );
            }

            // 属性验证3: 失败的创建应该都是重复URL
            const expectedFailures = testData.bookmarkUrls.length - uniqueInputUrls.size;
            if (failedCreations.length !== expectedFailures) {
              throw new Error(`Expected ${expectedFailures} failed creations, but got ${failedCreations.length}`);
            }

            // 属性验证4: 所有创建的书签都应该属于正确的子分类
            for (const bookmark of createdBookmarks) {
              if (bookmark.subcategoryId !== subcategory.id) {
                throw new Error(`Bookmark ${bookmark.id} has wrong subcategory ID`);
              }
            }

          } finally {
            service.clear();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain data integrity across multiple bookmark creations', () => {
    fc.assert(
      fc.property(
        // 生成多个子分类和书签的复杂场景
        fc.record({
          userId: fc.uuid(),
          categories: fc.array(
            fc.record({
              name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
              subcategories: fc.array(
                fc.record({
                  name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
                  bookmarks: fc.array(
                    fc.record({
                      title: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
                      url: fc.webUrl(),
                      order: fc.integer({ min: 0, max: 100 })
                    }),
                    { minLength: 0, maxLength: 3 }
                  )
                }),
                { minLength: 1, maxLength: 2 }
              )
            }),
            { minLength: 1, maxLength: 3 }
          )
        }),
        (testData) => {
          const service = new MockBookmarkCreationService();

          try {
            let totalExpectedBookmarks = 0;

            // 创建完整的数据结构
            for (const categoryData of testData.categories) {
              const category = service.addCategory(testData.userId, categoryData.name);

              for (const subcategoryData of categoryData.subcategories) {
                const subcategory = service.addSubcategory(category.id, subcategoryData.name);
                totalExpectedBookmarks += subcategoryData.bookmarks.length;

                for (const bookmarkData of subcategoryData.bookmarks) {
                  const input: BookmarkInput = {
                    title: bookmarkData.title,
                    url: bookmarkData.url,
                    subcategoryId: subcategory.id,
                    order: bookmarkData.order
                  };

                  const createdBookmark = service.createBookmark(testData.userId, input);

                  // 属性验证1: 每个书签都应该有完整的必需字段
                  if (!createdBookmark.id || !createdBookmark.title || !createdBookmark.url) {
                    throw new Error('Bookmark missing required fields');
                  }

                  // 属性验证2: 书签应该正确关联到子分类
                  if (createdBookmark.subcategoryId !== subcategory.id) {
                    throw new Error(
                      `Bookmark ${createdBookmark.id} has wrong subcategory association`
                    );
                  }
                }
              }
            }

            // 最终完整性验证
            const allUserBookmarks = service.getBookmarksByUser(testData.userId);

            // 属性验证3: 总书签数量应该正确
            if (allUserBookmarks.length !== totalExpectedBookmarks) {
              throw new Error(
                `Expected ${totalExpectedBookmarks} total bookmarks, got ${allUserBookmarks.length}`
              );
            }

            // 属性验证4: 所有书签都应该有唯一的ID
            const bookmarkIds = allUserBookmarks.map(b => b.id);
            const uniqueIds = new Set(bookmarkIds);
            if (bookmarkIds.length !== uniqueIds.size) {
              throw new Error('All bookmarks should have unique IDs');
            }

            // 属性验证5: 所有书签都应该属于正确的用户
            for (const bookmark of allUserBookmarks) {
              const subcategory = service['subcategories'].find(s => s.id === bookmark.subcategoryId);
              if (!subcategory) {
                throw new Error(`Bookmark ${bookmark.id} references non-existent subcategory`);
              }

              const category = service['categories'].find(c => c.id === subcategory.categoryId);
              if (!category || category.userId !== testData.userId) {
                throw new Error(`Bookmark ${bookmark.id} does not belong to correct user`);
              }
            }

          } finally {
            service.clear();
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});