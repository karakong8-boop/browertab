import { describe, it } from 'vitest';
import * as fc from 'fast-check';

/**
 * **Feature: bookmark-manager, Property 8: 书签删除完整性**
 * **Validates: Requirement 2.5**
 * 
 * Property: For any bookmark, after deletion operation, the bookmark should be 
 * completely removed from its subcategory and should not be returned in any query
 */

// 模拟书签删除完整性的数据结构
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

// 删除结果接口
interface DeleteResult {
  deletedBookmark: MockBookmark;
  remainingBookmarks: MockBookmark[];
}

// 模拟书签删除服务
class MockBookmarkDeleteService {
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

  createBookmark(userId: string, title: string, url: string, subcategoryId: string, order: number): MockBookmark {
    // 验证子分类权限
    const subcategory = this.subcategories.find(s => s.id === subcategoryId);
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
      title,
      url,
      subcategoryId,
      order,
      createdAt: now,
      updatedAt: now
    };

    this.bookmarks.push(bookmark);
    return bookmark;
  }

  // 删除书签的核心方法
  deleteBookmark(userId: string, bookmarkId: string): DeleteResult {
    // 查找书签并验证权限
    const bookmarkIndex = this.bookmarks.findIndex(b => b.id === bookmarkId);
    if (bookmarkIndex === -1) {
      throw new Error('书签不存在');
    }

    const bookmark = this.bookmarks[bookmarkIndex];
    
    // 验证权限
    const subcategory = this.subcategories.find(s => s.id === bookmark.subcategoryId);
    if (!subcategory) {
      throw new Error('书签关联的子分类不存在');
    }

    const category = this.categories.find(c => c.id === subcategory.categoryId);
    if (!category || category.userId !== userId) {
      throw new Error('无权限删除该书签');
    }

    // 执行删除
    const deletedBookmark = this.bookmarks.splice(bookmarkIndex, 1)[0];
    
    // 获取剩余的书签
    const remainingBookmarks = this.getBookmarksBySubcategory(bookmark.subcategoryId);

    return {
      deletedBookmark,
      remainingBookmarks
    };
  }

  getBookmark(bookmarkId: string): MockBookmark | undefined {
    return this.bookmarks.find(b => b.id === bookmarkId);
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

  getAllBookmarks(): MockBookmark[] {
    return [...this.bookmarks];
  }

  clear() {
    this.bookmarks = [];
    this.subcategories = [];
    this.categories = [];
  }
}

describe('Bookmark Delete Integrity Property Tests', () => {

  it('should completely remove bookmark from all queries after deletion', () => {
    fc.assert(
      fc.property(
        // 生成书签删除测试数据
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
              order: fc.integer({ min: 0, max: 1000 })
            }),
            { minLength: 1, maxLength: 5 }
          ),
          deleteIndex: fc.integer({ min: 0, max: 10 })
        }),
        (testData) => {
          const service = new MockBookmarkDeleteService();

          try {
            // 创建分类和子分类
            const category = service.addCategory(testData.userId, testData.category.name);
            const subcategory = service.addSubcategory(category.id, testData.subcategory.name);

            // 创建书签，确保URL唯一
            const createdBookmarks: MockBookmark[] = [];
            const usedUrls = new Set<string>();
            
            for (const bookmarkData of testData.bookmarks) {
              if (usedUrls.has(bookmarkData.url)) {
                continue; // 跳过重复URL
              }
              
              const bookmark = service.createBookmark(
                testData.userId,
                bookmarkData.title,
                bookmarkData.url,
                subcategory.id,
                bookmarkData.order
              );
              createdBookmarks.push(bookmark);
              usedUrls.add(bookmarkData.url);
            }

            if (createdBookmarks.length === 0) return; // 没有书签可删除

            // 记录删除前的状态
            const initialBookmarkCount = service.getAllBookmarks().length;
            const initialSubcategoryBookmarkCount = service.getBookmarksBySubcategory(subcategory.id).length;
            const initialUserBookmarkCount = service.getBookmarksByUser(testData.userId).length;

            // 选择要删除的书签
            const deleteIndex = testData.deleteIndex % createdBookmarks.length;
            const bookmarkToDelete = createdBookmarks[deleteIndex];

            // 执行删除操作
            const deleteResult = service.deleteBookmark(testData.userId, bookmarkToDelete.id);

            // 属性验证1: 删除结果应该包含正确的删除信息
            if (deleteResult.deletedBookmark.id !== bookmarkToDelete.id) {
              throw new Error(
                `Deleted bookmark ID mismatch: expected ${bookmarkToDelete.id}, got ${deleteResult.deletedBookmark.id}`
              );
            }

            if (deleteResult.deletedBookmark.title !== bookmarkToDelete.title) {
              throw new Error(
                `Deleted bookmark title mismatch: expected "${bookmarkToDelete.title}", got "${deleteResult.deletedBookmark.title}"`
              );
            }

            // 属性验证2: 书签应该从系统中完全移除
            const foundBookmark = service.getBookmark(bookmarkToDelete.id);
            if (foundBookmark) {
              throw new Error(`Deleted bookmark ${bookmarkToDelete.id} still exists in system`);
            }

            // 属性验证3: 书签不应该在子分类查询中出现
            const subcategoryBookmarks = service.getBookmarksBySubcategory(subcategory.id);
            const foundInSubcategory = subcategoryBookmarks.find(b => b.id === bookmarkToDelete.id);
            if (foundInSubcategory) {
              throw new Error(`Deleted bookmark ${bookmarkToDelete.id} still found in subcategory query`);
            }

            // 属性验证4: 书签不应该在用户查询中出现
            const userBookmarks = service.getBookmarksByUser(testData.userId);
            const foundInUserBookmarks = userBookmarks.find(b => b.id === bookmarkToDelete.id);
            if (foundInUserBookmarks) {
              throw new Error(`Deleted bookmark ${bookmarkToDelete.id} still found in user query`);
            }

            // 属性验证5: 书签不应该在全局查询中出现
            const allBookmarks = service.getAllBookmarks();
            const foundInAllBookmarks = allBookmarks.find(b => b.id === bookmarkToDelete.id);
            if (foundInAllBookmarks) {
              throw new Error(`Deleted bookmark ${bookmarkToDelete.id} still found in global query`);
            }

            // 属性验证6: 验证数量的一致性
            const finalBookmarkCount = service.getAllBookmarks().length;
            const finalSubcategoryBookmarkCount = service.getBookmarksBySubcategory(subcategory.id).length;
            const finalUserBookmarkCount = service.getBookmarksByUser(testData.userId).length;

            if (finalBookmarkCount !== initialBookmarkCount - 1) {
              throw new Error(
                `Total bookmark count inconsistency: expected ${initialBookmarkCount - 1}, got ${finalBookmarkCount}`
              );
            }

            if (finalSubcategoryBookmarkCount !== initialSubcategoryBookmarkCount - 1) {
              throw new Error(
                `Subcategory bookmark count inconsistency: expected ${initialSubcategoryBookmarkCount - 1}, got ${finalSubcategoryBookmarkCount}`
              );
            }

            if (finalUserBookmarkCount !== initialUserBookmarkCount - 1) {
              throw new Error(
                `User bookmark count inconsistency: expected ${initialUserBookmarkCount - 1}, got ${finalUserBookmarkCount}`
              );
            }

            // 属性验证7: 剩余书签应该保持完整
            for (const remainingBookmark of deleteResult.remainingBookmarks) {
              const foundRemaining = service.getBookmark(remainingBookmark.id);
              if (!foundRemaining) {
                throw new Error(`Remaining bookmark ${remainingBookmark.id} not found after deletion`);
              }

              if (foundRemaining.subcategoryId !== subcategory.id) {
                throw new Error(`Remaining bookmark ${remainingBookmark.id} has wrong subcategory association`);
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

  it('should handle multiple bookmark deletions correctly', () => {
    fc.assert(
      fc.property(
        // 生成多个删除操作的测试数据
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
            { minLength: 2, maxLength: 6 }
          ),
          deletionSequence: fc.array(
            fc.integer({ min: 0, max: 10 }), // 书签索引序列
            { minLength: 1, maxLength: 4 }
          )
        }),
        (testData) => {
          const service = new MockBookmarkDeleteService();

          try {
            // 创建分类和子分类
            const category = service.addCategory(testData.userId, testData.categoryName);
            const subcategory = service.addSubcategory(category.id, testData.subcategoryName);

            // 创建书签，确保URL唯一
            const createdBookmarks: MockBookmark[] = [];
            const usedUrls = new Set<string>();
            
            for (const bookmarkData of testData.bookmarks) {
              if (usedUrls.has(bookmarkData.url)) {
                continue;
              }
              
              const bookmark = service.createBookmark(
                testData.userId,
                bookmarkData.title,
                bookmarkData.url,
                subcategory.id,
                bookmarkData.order
              );
              createdBookmarks.push(bookmark);
              usedUrls.add(bookmarkData.url);
            }

            if (createdBookmarks.length === 0) return;

            // 执行删除序列
            const deletedBookmarkIds = new Set<string>();
            let remainingBookmarks = [...createdBookmarks];

            for (const deletionIndex of testData.deletionSequence) {
              if (remainingBookmarks.length === 0) break;

              const bookmarkIndex = deletionIndex % remainingBookmarks.length;
              const bookmarkToDelete = remainingBookmarks[bookmarkIndex];

              // 记录删除前的状态
              const beforeDeletionCount = service.getAllBookmarks().length;

              // 执行删除
              const deleteResult = service.deleteBookmark(testData.userId, bookmarkToDelete.id);
              deletedBookmarkIds.add(bookmarkToDelete.id);

              // 从剩余列表中移除
              remainingBookmarks = remainingBookmarks.filter(b => b.id !== bookmarkToDelete.id);

              // 属性验证1: 删除后数量应该正确减少
              const afterDeletionCount = service.getAllBookmarks().length;
              if (afterDeletionCount !== beforeDeletionCount - 1) {
                throw new Error(
                  `Bookmark count should decrease by 1: expected ${beforeDeletionCount - 1}, got ${afterDeletionCount}`
                );
              }

              // 属性验证2: 被删除的书签不应该存在
              const foundDeleted = service.getBookmark(bookmarkToDelete.id);
              if (foundDeleted) {
                throw new Error(`Deleted bookmark ${bookmarkToDelete.id} still exists`);
              }

              // 属性验证3: 剩余书签应该仍然存在
              for (const remaining of remainingBookmarks) {
                const foundRemaining = service.getBookmark(remaining.id);
                if (!foundRemaining) {
                  throw new Error(`Remaining bookmark ${remaining.id} should still exist`);
                }
              }
            }

            // 最终验证
            const finalBookmarks = service.getAllBookmarks();

            // 属性验证4: 最终数量应该正确
            const expectedFinalCount = createdBookmarks.length - deletedBookmarkIds.size;
            if (finalBookmarks.length !== expectedFinalCount) {
              throw new Error(
                `Final bookmark count mismatch: expected ${expectedFinalCount}, got ${finalBookmarks.length}`
              );
            }

            // 属性验证5: 所有被删除的书签都不应该存在
            for (const deletedId of deletedBookmarkIds) {
              const foundDeleted = service.getBookmark(deletedId);
              if (foundDeleted) {
                throw new Error(`Deleted bookmark ${deletedId} still exists in final check`);
              }
            }

            // 属性验证6: 所有剩余的书签都应该存在
            for (const remaining of remainingBookmarks) {
              const foundRemaining = service.getBookmark(remaining.id);
              if (!foundRemaining) {
                throw new Error(`Remaining bookmark ${remaining.id} not found in final check`);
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

  it('should maintain referential integrity after bookmark deletion', () => {
    fc.assert(
      fc.property(
        // 生成跨多个子分类的书签删除测试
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
                      order: fc.integer({ min: 0, max: 1000 })
                    }),
                    { minLength: 0, maxLength: 3 }
                  )
                }),
                { minLength: 1, maxLength: 2 }
              )
            }),
            { minLength: 1, maxLength: 3 }
          ),
          deletionTargets: fc.array(
            fc.record({
              categoryIndex: fc.integer({ min: 0, max: 10 }),
              subcategoryIndex: fc.integer({ min: 0, max: 10 }),
              bookmarkIndex: fc.integer({ min: 0, max: 10 })
            }),
            { minLength: 1, maxLength: 3 }
          )
        }),
        (testData) => {
          const service = new MockBookmarkDeleteService();

          try {
            // 创建完整的数据结构
            const allBookmarks: MockBookmark[] = [];
            const subcategoryBookmarkMap = new Map<string, MockBookmark[]>();

            for (const categoryData of testData.categories) {
              const category = service.addCategory(testData.userId, categoryData.name);

              for (const subcategoryData of categoryData.subcategories) {
                const subcategory = service.addSubcategory(category.id, subcategoryData.name);
                const subcategoryBookmarks: MockBookmark[] = [];

                // 使用Set确保URL唯一性
                const usedUrls = new Set<string>();
                for (const bookmarkData of subcategoryData.bookmarks) {
                  if (usedUrls.has(bookmarkData.url)) {
                    continue;
                  }

                  const bookmark = service.createBookmark(
                    testData.userId,
                    bookmarkData.title,
                    bookmarkData.url,
                    subcategory.id,
                    bookmarkData.order
                  );
                  
                  allBookmarks.push(bookmark);
                  subcategoryBookmarks.push(bookmark);
                  usedUrls.add(bookmarkData.url);
                }

                subcategoryBookmarkMap.set(subcategory.id, subcategoryBookmarks);
              }
            }

            if (allBookmarks.length === 0) return; // 没有书签可删除

            // 执行删除操作
            const deletedBookmarks: MockBookmark[] = [];
            
            for (const target of testData.deletionTargets) {
              const availableBookmarks = service.getAllBookmarks();
              if (availableBookmarks.length === 0) break;

              // 随机选择一个书签删除
              const bookmarkIndex = target.bookmarkIndex % availableBookmarks.length;
              const bookmarkToDelete = availableBookmarks[bookmarkIndex];

              const deleteResult = service.deleteBookmark(testData.userId, bookmarkToDelete.id);
              deletedBookmarks.push(deleteResult.deletedBookmark);
            }

            // 验证引用完整性
            const remainingBookmarks = service.getAllBookmarks();

            // 属性验证1: 所有剩余书签都应该有有效的子分类引用
            for (const bookmark of remainingBookmarks) {
              const subcategory = service['subcategories'].find(s => s.id === bookmark.subcategoryId);
              if (!subcategory) {
                throw new Error(`Bookmark ${bookmark.id} references non-existent subcategory ${bookmark.subcategoryId}`);
              }

              const category = service['categories'].find(c => c.id === subcategory.categoryId);
              if (!category) {
                throw new Error(`Subcategory ${subcategory.id} references non-existent category ${subcategory.categoryId}`);
              }

              if (category.userId !== testData.userId) {
                throw new Error(`Bookmark ${bookmark.id} belongs to wrong user`);
              }
            }

            // 属性验证2: 每个子分类的书签查询应该一致
            for (const subcategory of service['subcategories']) {
              const subcategoryBookmarks = service.getBookmarksBySubcategory(subcategory.id);
              
              for (const bookmark of subcategoryBookmarks) {
                if (bookmark.subcategoryId !== subcategory.id) {
                  throw new Error(
                    `Bookmark ${bookmark.id} in subcategory ${subcategory.id} has wrong subcategoryId: ${bookmark.subcategoryId}`
                  );
                }

                // 验证书签确实存在于全局列表中
                const foundInGlobal = remainingBookmarks.find(b => b.id === bookmark.id);
                if (!foundInGlobal) {
                  throw new Error(`Bookmark ${bookmark.id} found in subcategory query but not in global query`);
                }
              }
            }

            // 属性验证3: 用户查询应该返回所有剩余书签
            const userBookmarks = service.getBookmarksByUser(testData.userId);
            if (userBookmarks.length !== remainingBookmarks.length) {
              throw new Error(
                `User query returned ${userBookmarks.length} bookmarks, but global query returned ${remainingBookmarks.length}`
              );
            }

            // 属性验证4: 所有删除的书签都不应该在任何查询中出现
            for (const deletedBookmark of deletedBookmarks) {
              const foundInGlobal = service.getBookmark(deletedBookmark.id);
              if (foundInGlobal) {
                throw new Error(`Deleted bookmark ${deletedBookmark.id} still found in global query`);
              }

              const foundInUser = userBookmarks.find(b => b.id === deletedBookmark.id);
              if (foundInUser) {
                throw new Error(`Deleted bookmark ${deletedBookmark.id} still found in user query`);
              }

              const foundInSubcategory = service.getBookmarksBySubcategory(deletedBookmark.subcategoryId)
                .find(b => b.id === deletedBookmark.id);
              if (foundInSubcategory) {
                throw new Error(`Deleted bookmark ${deletedBookmark.id} still found in subcategory query`);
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

  it('should handle deletion of non-existent bookmarks gracefully', () => {
    fc.assert(
      fc.property(
        // 生成删除不存在书签的测试数据
        fc.record({
          userId: fc.uuid(),
          categoryName: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          subcategoryName: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          existingBookmarks: fc.array(
            fc.record({
              title: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
              url: fc.webUrl(),
              order: fc.integer({ min: 0, max: 1000 })
            }),
            { minLength: 0, maxLength: 3 }
          ),
          nonExistentBookmarkIds: fc.array(
            fc.uuid(),
            { minLength: 1, maxLength: 3 }
          )
        }),
        (testData) => {
          const service = new MockBookmarkDeleteService();

          try {
            // 创建分类和子分类
            const category = service.addCategory(testData.userId, testData.categoryName);
            const subcategory = service.addSubcategory(category.id, testData.subcategoryName);

            // 创建一些存在的书签
            const createdBookmarks: MockBookmark[] = [];
            const usedUrls = new Set<string>();
            
            for (const bookmarkData of testData.existingBookmarks) {
              if (usedUrls.has(bookmarkData.url)) {
                continue;
              }
              
              const bookmark = service.createBookmark(
                testData.userId,
                bookmarkData.title,
                bookmarkData.url,
                subcategory.id,
                bookmarkData.order
              );
              createdBookmarks.push(bookmark);
              usedUrls.add(bookmarkData.url);
            }

            // 记录初始状态
            const initialBookmarkCount = service.getAllBookmarks().length;

            // 尝试删除不存在的书签
            for (const nonExistentId of testData.nonExistentBookmarkIds) {
              // 确保这个ID确实不存在
              const existingBookmark = service.getBookmark(nonExistentId);
              if (existingBookmark) {
                continue; // 跳过意外存在的ID
              }

              let deletionFailed = false;
              try {
                service.deleteBookmark(testData.userId, nonExistentId);
              } catch (error) {
                if (error instanceof Error && error.message === '书签不存在') {
                  deletionFailed = true;
                } else {
                  throw error;
                }
              }

              // 属性验证1: 删除不存在的书签应该失败
              if (!deletionFailed) {
                throw new Error(`Deletion of non-existent bookmark ${nonExistentId} should have failed`);
              }

              // 属性验证2: 系统状态不应该改变
              const currentBookmarkCount = service.getAllBookmarks().length;
              if (currentBookmarkCount !== initialBookmarkCount) {
                throw new Error(
                  `Bookmark count should not change after failed deletion: expected ${initialBookmarkCount}, got ${currentBookmarkCount}`
                );
              }

              // 属性验证3: 所有现有书签应该仍然存在
              for (const existingBookmark of createdBookmarks) {
                const foundBookmark = service.getBookmark(existingBookmark.id);
                if (!foundBookmark) {
                  throw new Error(`Existing bookmark ${existingBookmark.id} should not be affected by failed deletion`);
                }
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