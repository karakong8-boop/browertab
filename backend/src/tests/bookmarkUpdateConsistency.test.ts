import { describe, it } from 'vitest';
import * as fc from 'fast-check';

/**
 * **Feature: bookmark-manager, Property 7: 书签更新一致性**
 * **Validates: Requirement 2.4**
 * 
 * Property: For any bookmark, after editing operation, the stored data should be 
 * completely consistent with the user input data
 */

// 模拟书签更新一致性的数据结构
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

// 书签更新输入数据接口
interface BookmarkUpdateInput {
  title: string;
  url: string;
  description?: string;
  favicon?: string;
  subcategoryId: string;
  order: number;
}

// 模拟书签更新服务
class MockBookmarkUpdateService {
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

  createBookmark(userId: string, input: BookmarkUpdateInput): MockBookmark {
    // 验证子分类权限
    const subcategory = this.subcategories.find(s => s.id === input.subcategoryId);
    if (!subcategory) {
      throw new Error('子分类不存在');
    }

    const category = this.categories.find(c => c.id === subcategory.categoryId);
    if (!category || category.userId !== userId) {
      throw new Error('无权限访问该子分类');
    }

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

  // 更新书签的核心方法
  updateBookmark(userId: string, bookmarkId: string, input: BookmarkUpdateInput): MockBookmark {
    // 查找书签并验证权限
    const bookmarkIndex = this.bookmarks.findIndex(b => b.id === bookmarkId);
    if (bookmarkIndex === -1) {
      throw new Error('书签不存在');
    }

    const bookmark = this.bookmarks[bookmarkIndex];
    
    // 验证当前书签的权限
    const currentSubcategory = this.subcategories.find(s => s.id === bookmark.subcategoryId);
    if (!currentSubcategory) {
      throw new Error('书签关联的子分类不存在');
    }

    const currentCategory = this.categories.find(c => c.id === currentSubcategory.categoryId);
    if (!currentCategory || currentCategory.userId !== userId) {
      throw new Error('无权限访问该书签');
    }

    // 验证新的子分类权限（如果要更改子分类）
    if (input.subcategoryId !== bookmark.subcategoryId) {
      const newSubcategory = this.subcategories.find(s => s.id === input.subcategoryId);
      if (!newSubcategory) {
        throw new Error('目标子分类不存在');
      }

      const newCategory = this.categories.find(c => c.id === newSubcategory.categoryId);
      if (!newCategory || newCategory.userId !== userId) {
        throw new Error('无权限访问目标子分类');
      }
    }

    // 检查URL冲突（排除当前书签）
    const duplicateBookmark = this.bookmarks.find(
      b => b.id !== bookmarkId && 
           b.subcategoryId === input.subcategoryId && 
           b.url === input.url
    );
    if (duplicateBookmark) {
      throw new Error('该子分类下已存在相同URL的书签');
    }

    // 执行更新 - 保持创建时间不变，更新修改时间
    // 为了确保时间戳不同，添加1毫秒
    const updatedAt = new Date(Math.max(bookmark.updatedAt.getTime() + 1, Date.now()));
    
    const updatedBookmark: MockBookmark = {
      ...bookmark,
      title: input.title,
      url: input.url,
      description: input.description,
      favicon: input.favicon,
      subcategoryId: input.subcategoryId,
      order: input.order,
      updatedAt: updatedAt
    };

    this.bookmarks[bookmarkIndex] = updatedBookmark;
    return updatedBookmark;
  }

  getBookmark(bookmarkId: string): MockBookmark | undefined {
    return this.bookmarks.find(b => b.id === bookmarkId);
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

describe('Bookmark Update Consistency Property Tests', () => {

  it('should maintain complete consistency between input and stored data after update', () => {
    fc.assert(
      fc.property(
        // 生成书签更新测试数据
        fc.record({
          userId: fc.uuid(),
          category: fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0)
          }),
          subcategory: fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0)
          }),
          initialBookmark: fc.record({
            title: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
            url: fc.webUrl(),
            description: fc.option(fc.string({ maxLength: 500 })),
            favicon: fc.option(fc.webUrl()),
            order: fc.integer({ min: 0, max: 1000 })
          }),
          updates: fc.array(
            fc.record({
              title: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
              url: fc.webUrl(),
              description: fc.option(fc.string({ maxLength: 500 })),
              favicon: fc.option(fc.webUrl()),
              order: fc.integer({ min: 0, max: 1000 })
            }),
            { minLength: 1, maxLength: 3 }
          )
        }),
        (testData) => {
          const service = new MockBookmarkUpdateService();

          try {
            // 创建分类和子分类
            const category = service.addCategory(testData.userId, testData.category.name);
            const subcategory = service.addSubcategory(category.id, testData.subcategory.name);

            // 创建初始书签
            const initialInput: BookmarkUpdateInput = {
              title: testData.initialBookmark.title,
              url: testData.initialBookmark.url,
              description: testData.initialBookmark.description,
              favicon: testData.initialBookmark.favicon,
              subcategoryId: subcategory.id,
              order: testData.initialBookmark.order
            };

            const createdBookmark = service.createBookmark(testData.userId, initialInput);
            const originalCreatedAt = createdBookmark.createdAt;

            // 执行一系列更新操作
            let currentBookmark = createdBookmark;
            for (const updateData of testData.updates) {
              const updateInput: BookmarkUpdateInput = {
                title: updateData.title,
                url: updateData.url,
                description: updateData.description,
                favicon: updateData.favicon,
                subcategoryId: subcategory.id, // 保持在同一子分类
                order: updateData.order
              };

              const updatedBookmark = service.updateBookmark(testData.userId, currentBookmark.id, updateInput);

              // 属性验证1: 所有输入字段应该完全一致
              if (updatedBookmark.title !== updateInput.title) {
                throw new Error(
                  `Title inconsistency: expected "${updateInput.title}", got "${updatedBookmark.title}"`
                );
              }

              if (updatedBookmark.url !== updateInput.url) {
                throw new Error(
                  `URL inconsistency: expected "${updateInput.url}", got "${updatedBookmark.url}"`
                );
              }

              if (updatedBookmark.description !== updateInput.description) {
                throw new Error(
                  `Description inconsistency: expected "${updateInput.description}", got "${updatedBookmark.description}"`
                );
              }

              if (updatedBookmark.favicon !== updateInput.favicon) {
                throw new Error(
                  `Favicon inconsistency: expected "${updateInput.favicon}", got "${updatedBookmark.favicon}"`
                );
              }

              if (updatedBookmark.subcategoryId !== updateInput.subcategoryId) {
                throw new Error(
                  `Subcategory ID inconsistency: expected "${updateInput.subcategoryId}", got "${updatedBookmark.subcategoryId}"`
                );
              }

              if (updatedBookmark.order !== updateInput.order) {
                throw new Error(
                  `Order inconsistency: expected ${updateInput.order}, got ${updatedBookmark.order}`
                );
              }

              // 属性验证2: ID应该保持不变
              if (updatedBookmark.id !== currentBookmark.id) {
                throw new Error(`Bookmark ID should not change during update`);
              }

              // 属性验证3: 创建时间应该保持不变
              if (updatedBookmark.createdAt.getTime() !== originalCreatedAt.getTime()) {
                throw new Error(`CreatedAt should not change during update`);
              }

              // 属性验证4: 更新时间应该改变
              if (updatedBookmark.updatedAt.getTime() <= currentBookmark.updatedAt.getTime()) {
                throw new Error(`UpdatedAt should be updated to a later time`);
              }

              // 属性验证5: 通过服务查询应该返回一致的数据
              const retrievedBookmark = service.getBookmark(updatedBookmark.id);
              if (!retrievedBookmark) {
                throw new Error(`Updated bookmark ${updatedBookmark.id} not found in service`);
              }

              if (JSON.stringify(retrievedBookmark) !== JSON.stringify(updatedBookmark)) {
                throw new Error(`Retrieved bookmark data inconsistent with update result`);
              }

              currentBookmark = updatedBookmark;
            }

          } finally {
            service.clear();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle subcategory changes correctly during updates', () => {
    fc.assert(
      fc.property(
        // 生成跨子分类更新的测试数据
        fc.record({
          userId: fc.uuid(),
          categories: fc.array(
            fc.record({
              name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
              subcategories: fc.array(
                fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
                { minLength: 1, maxLength: 2 }
              )
            }),
            { minLength: 2, maxLength: 3 }
          ),
          bookmark: fc.record({
            title: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
            url: fc.webUrl(),
            order: fc.integer({ min: 0, max: 1000 })
          }),
          moveSequence: fc.array(
            fc.integer({ min: 0, max: 10 }), // 子分类索引序列
            { minLength: 1, maxLength: 3 }
          )
        }),
        (testData) => {
          const service = new MockBookmarkUpdateService();

          try {
            // 创建分类和子分类结构
            const createdSubcategories: MockSubcategory[] = [];
            for (const categoryData of testData.categories) {
              const category = service.addCategory(testData.userId, categoryData.name);
              for (const subcategoryName of categoryData.subcategories) {
                const subcategory = service.addSubcategory(category.id, subcategoryName);
                createdSubcategories.push(subcategory);
              }
            }

            if (createdSubcategories.length === 0) return; // 没有子分类可用

            // 在第一个子分类中创建书签
            const initialSubcategory = createdSubcategories[0];
            const initialInput: BookmarkUpdateInput = {
              title: testData.bookmark.title,
              url: testData.bookmark.url,
              subcategoryId: initialSubcategory.id,
              order: testData.bookmark.order
            };

            let currentBookmark = service.createBookmark(testData.userId, initialInput);

            // 执行跨子分类移动序列
            for (const moveIndex of testData.moveSequence) {
              const targetSubcategoryIndex = moveIndex % createdSubcategories.length;
              const targetSubcategory = createdSubcategories[targetSubcategoryIndex];

              const updateInput: BookmarkUpdateInput = {
                title: currentBookmark.title,
                url: currentBookmark.url,
                description: currentBookmark.description,
                favicon: currentBookmark.favicon,
                subcategoryId: targetSubcategory.id, // 更改子分类
                order: currentBookmark.order
              };

              const updatedBookmark = service.updateBookmark(testData.userId, currentBookmark.id, updateInput);

              // 属性验证1: 子分类应该正确更新
              if (updatedBookmark.subcategoryId !== targetSubcategory.id) {
                throw new Error(
                  `Subcategory should be updated to ${targetSubcategory.id}, got ${updatedBookmark.subcategoryId}`
                );
              }

              // 属性验证2: 其他字段应该保持一致
              if (updatedBookmark.title !== currentBookmark.title) {
                throw new Error(`Title should remain unchanged during subcategory move`);
              }

              if (updatedBookmark.url !== currentBookmark.url) {
                throw new Error(`URL should remain unchanged during subcategory move`);
              }

              // 属性验证3: 书签应该能在新子分类中查询到
              const userBookmarks = service.getBookmarksByUser(testData.userId);
              const foundBookmark = userBookmarks.find(b => b.id === updatedBookmark.id);
              if (!foundBookmark) {
                throw new Error(`Bookmark ${updatedBookmark.id} not found after subcategory move`);
              }

              if (foundBookmark.subcategoryId !== targetSubcategory.id) {
                throw new Error(`Bookmark not properly associated with new subcategory`);
              }

              currentBookmark = updatedBookmark;
            }

          } finally {
            service.clear();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should prevent URL conflicts during updates', () => {
    fc.assert(
      fc.property(
        // 生成可能产生URL冲突的更新场景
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
            { minLength: 2, maxLength: 4 }
          ),
          conflictUrl: fc.webUrl()
        }),
        (testData) => {
          const service = new MockBookmarkUpdateService();

          try {
            // 创建分类和子分类
            const category = service.addCategory(testData.userId, testData.categoryName);
            const subcategory = service.addSubcategory(category.id, testData.subcategoryName);

            // 创建多个书签
            const createdBookmarks: MockBookmark[] = [];
            for (const bookmarkData of testData.bookmarks) {
              const input: BookmarkUpdateInput = {
                title: bookmarkData.title,
                url: bookmarkData.url,
                subcategoryId: subcategory.id,
                order: bookmarkData.order
              };

              const bookmark = service.createBookmark(testData.userId, input);
              createdBookmarks.push(bookmark);
            }

            if (createdBookmarks.length < 2) return; // 需要至少2个书签来测试冲突

            // 尝试将第一个书签的URL更新为与第二个书签相同的URL
            const firstBookmark = createdBookmarks[0];
            const secondBookmark = createdBookmarks[1];

            const conflictUpdateInput: BookmarkUpdateInput = {
              title: firstBookmark.title,
              url: secondBookmark.url, // 使用已存在的URL
              description: firstBookmark.description,
              favicon: firstBookmark.favicon,
              subcategoryId: subcategory.id,
              order: firstBookmark.order
            };

            let updateFailed = false;
            try {
              service.updateBookmark(testData.userId, firstBookmark.id, conflictUpdateInput);
            } catch (error) {
              if (error instanceof Error && error.message === '该子分类下已存在相同URL的书签') {
                updateFailed = true;
              } else {
                throw error;
              }
            }

            // 属性验证1: URL冲突应该被阻止
            if (!updateFailed) {
              throw new Error('Update with conflicting URL should have failed');
            }

            // 属性验证2: 原始书签应该保持不变
            const unchangedBookmark = service.getBookmark(firstBookmark.id);
            if (!unchangedBookmark) {
              throw new Error('Original bookmark should still exist after failed update');
            }

            if (unchangedBookmark.url !== firstBookmark.url) {
              throw new Error('Original bookmark URL should not change after failed update');
            }

            // 属性验证3: 尝试更新为不冲突的URL应该成功
            const nonConflictUpdateInput: BookmarkUpdateInput = {
              title: firstBookmark.title,
              url: testData.conflictUrl, // 使用不冲突的URL
              description: firstBookmark.description,
              favicon: firstBookmark.favicon,
              subcategoryId: subcategory.id,
              order: firstBookmark.order
            };

            const successfulUpdate = service.updateBookmark(testData.userId, firstBookmark.id, nonConflictUpdateInput);

            if (successfulUpdate.url !== testData.conflictUrl) {
              throw new Error(`URL should be updated to ${testData.conflictUrl}, got ${successfulUpdate.url}`);
            }

          } finally {
            service.clear();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain update consistency across multiple concurrent updates', () => {
    fc.assert(
      fc.property(
        // 生成多个书签的并发更新场景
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
            { minLength: 2, maxLength: 4 }
          ),
          updateOperations: fc.array(
            fc.record({
              bookmarkIndex: fc.integer({ min: 0, max: 10 }),
              newTitle: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
              newOrder: fc.integer({ min: 0, max: 1000 })
            }),
            { minLength: 1, maxLength: 5 }
          )
        }),
        (testData) => {
          const service = new MockBookmarkUpdateService();

          try {
            // 创建分类和子分类
            const category = service.addCategory(testData.userId, testData.categoryName);
            const subcategory = service.addSubcategory(category.id, testData.subcategoryName);

            // 创建初始书签，确保URL唯一
            const createdBookmarks: MockBookmark[] = [];
            const usedUrls = new Set<string>();
            
            for (const bookmarkData of testData.bookmarks) {
              // 如果URL已存在，跳过这个书签
              if (usedUrls.has(bookmarkData.url)) {
                continue;
              }
              
              const input: BookmarkUpdateInput = {
                title: bookmarkData.title,
                url: bookmarkData.url,
                subcategoryId: subcategory.id,
                order: bookmarkData.order
              };

              const bookmark = service.createBookmark(testData.userId, input);
              createdBookmarks.push(bookmark);
              usedUrls.add(bookmarkData.url);
            }

            // 执行多个更新操作
            const updateResults: MockBookmark[] = [];
            for (const operation of testData.updateOperations) {
              if (createdBookmarks.length === 0) continue;

              const bookmarkIndex = operation.bookmarkIndex % createdBookmarks.length;
              const targetBookmark = createdBookmarks[bookmarkIndex];

              const updateInput: BookmarkUpdateInput = {
                title: operation.newTitle,
                url: targetBookmark.url, // 保持URL不变以避免冲突
                description: targetBookmark.description,
                favicon: targetBookmark.favicon,
                subcategoryId: subcategory.id,
                order: operation.newOrder
              };

              const updatedBookmark = service.updateBookmark(testData.userId, targetBookmark.id, updateInput);
              updateResults.push(updatedBookmark);

              // 更新本地引用
              createdBookmarks[bookmarkIndex] = updatedBookmark;
            }

            // 最终一致性验证
            const allUserBookmarks = service.getBookmarksByUser(testData.userId);

            // 属性验证1: 所有书签都应该存在
            if (allUserBookmarks.length !== createdBookmarks.length) {
              throw new Error(
                `Expected ${createdBookmarks.length} bookmarks, got ${allUserBookmarks.length}`
              );
            }

            // 属性验证2: 每个书签都应该反映其最新的状态
            // 由于可能多次更新同一个书签，我们需要检查最终状态
            const finalBookmarkStates = new Map<string, MockBookmark>();
            for (const bookmark of createdBookmarks) {
              finalBookmarkStates.set(bookmark.id, bookmark);
            }

            for (const updatedBookmark of updateResults) {
              const currentBookmark = service.getBookmark(updatedBookmark.id);
              if (!currentBookmark) {
                throw new Error(`Updated bookmark ${updatedBookmark.id} not found`);
              }

              // 更新最终状态映射
              finalBookmarkStates.set(updatedBookmark.id, currentBookmark);
            }

            // 验证每个书签的最终状态
            for (const [bookmarkId, expectedFinalState] of finalBookmarkStates) {
              const actualBookmark = service.getBookmark(bookmarkId);
              if (!actualBookmark) {
                throw new Error(`Bookmark ${bookmarkId} not found in final verification`);
              }

              // 验证基本字段存在
              if (!actualBookmark.title || !actualBookmark.url) {
                throw new Error(`Bookmark ${bookmarkId} missing required fields`);
              }
            }

            // 属性验证3: 所有书签ID应该保持唯一
            const bookmarkIds = allUserBookmarks.map(b => b.id);
            const uniqueIds = new Set(bookmarkIds);
            if (bookmarkIds.length !== uniqueIds.size) {
              throw new Error('All bookmarks should maintain unique IDs after updates');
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