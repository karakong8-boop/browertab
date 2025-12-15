import { describe, it } from 'vitest';
import * as fc from 'fast-check';

/**
 * **Feature: bookmark-manager, Property 4: 级联删除一致性**
 * **Validates: Requirement 1.5**
 * 
 * Property: For any category, when deleted, all its subcategories and contained bookmarks 
 * should also be deleted, and no orphaned data should remain in the system
 */

// 模拟级联删除的数据结构
interface MockCategory {
  id: string;
  name: string;
  userId: string;
}

interface MockSubcategory {
  id: string;
  name: string;
  categoryId: string;
}

interface MockBookmark {
  id: string;
  title: string;
  url: string;
  subcategoryId: string;
}

// 模拟级联删除服务
class MockCascadeDeleteService {
  private categories: MockCategory[] = [];
  private subcategories: MockSubcategory[] = [];
  private bookmarks: MockBookmark[] = [];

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

  addBookmark(subcategoryId: string, title: string, url: string): MockBookmark {
    const subcategory = this.subcategories.find(s => s.id === subcategoryId);
    if (!subcategory) {
      throw new Error('子分类不存在');
    }

    const bookmark: MockBookmark = {
      id: `book-${Date.now()}-${Math.random()}`,
      title,
      url,
      subcategoryId
    };
    this.bookmarks.push(bookmark);
    return bookmark;
  }

  // 级联删除分类
  deleteCategory(categoryId: string): {
    deletedCategory: MockCategory | null;
    deletedSubcategories: MockSubcategory[];
    deletedBookmarks: MockBookmark[];
  } {
    const category = this.categories.find(c => c.id === categoryId);
    if (!category) {
      return {
        deletedCategory: null,
        deletedSubcategories: [],
        deletedBookmarks: []
      };
    }

    // 找到所有要删除的子分类
    const subcategoriesToDelete = this.subcategories.filter(s => s.categoryId === categoryId);
    
    // 找到所有要删除的书签
    const bookmarksToDelete: MockBookmark[] = [];
    for (const subcategory of subcategoriesToDelete) {
      const bookmarksInSubcategory = this.bookmarks.filter(b => b.subcategoryId === subcategory.id);
      bookmarksToDelete.push(...bookmarksInSubcategory);
    }

    // 执行删除
    this.categories = this.categories.filter(c => c.id !== categoryId);
    this.subcategories = this.subcategories.filter(s => s.categoryId !== categoryId);
    
    for (const subcategory of subcategoriesToDelete) {
      this.bookmarks = this.bookmarks.filter(b => b.subcategoryId !== subcategory.id);
    }

    return {
      deletedCategory: category,
      deletedSubcategories: subcategoriesToDelete,
      deletedBookmarks: bookmarksToDelete
    };
  }

  // 删除子分类（也需要级联删除书签）
  deleteSubcategory(subcategoryId: string): {
    deletedSubcategory: MockSubcategory | null;
    deletedBookmarks: MockBookmark[];
  } {
    const subcategory = this.subcategories.find(s => s.id === subcategoryId);
    if (!subcategory) {
      return {
        deletedSubcategory: null,
        deletedBookmarks: []
      };
    }

    // 找到所有要删除的书签
    const bookmarksToDelete = this.bookmarks.filter(b => b.subcategoryId === subcategoryId);

    // 执行删除
    this.subcategories = this.subcategories.filter(s => s.id !== subcategoryId);
    this.bookmarks = this.bookmarks.filter(b => b.subcategoryId !== subcategoryId);

    return {
      deletedSubcategory: subcategory,
      deletedBookmarks: bookmarksToDelete
    };
  }

  getAllCategories(): MockCategory[] {
    return this.categories;
  }

  getAllSubcategories(): MockSubcategory[] {
    return this.subcategories;
  }

  getAllBookmarks(): MockBookmark[] {
    return this.bookmarks;
  }

  clear() {
    this.categories = [];
    this.subcategories = [];
    this.bookmarks = [];
  }
}

describe('Cascade Delete Consistency Property Tests', () => {

  it('should cascade delete all related data when deleting a category', () => {
    fc.assert(
      fc.property(
        // 生成分类层级结构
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
                      title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
                      url: fc.webUrl()
                    }),
                    { minLength: 0, maxLength: 3 }
                  )
                }),
                { minLength: 0, maxLength: 3 }
              )
            }),
            { minLength: 1, maxLength: 4 }
          ),
          categoryToDeleteIndex: fc.integer({ min: 0, max: 10 })
        }),
        (testData) => {
          const service = new MockCascadeDeleteService();
          const createdCategories: MockCategory[] = [];
          const createdSubcategories: MockSubcategory[] = [];
          const createdBookmarks: MockBookmark[] = [];

          try {
            // 创建完整的数据结构
            for (const categoryData of testData.categories) {
              const category = service.addCategory(testData.userId, categoryData.name);
              createdCategories.push(category);

              for (const subcategoryData of categoryData.subcategories) {
                const subcategory = service.addSubcategory(category.id, subcategoryData.name);
                createdSubcategories.push(subcategory);

                for (const bookmarkData of subcategoryData.bookmarks) {
                  const bookmark = service.addBookmark(subcategory.id, bookmarkData.title, bookmarkData.url);
                  createdBookmarks.push(bookmark);
                }
              }
            }

            // 记录删除前的状态
            const initialCategoryCount = service.getAllCategories().length;
            const initialSubcategoryCount = service.getAllSubcategories().length;
            const initialBookmarkCount = service.getAllBookmarks().length;

            // 选择要删除的分类
            if (createdCategories.length === 0) return; // 没有分类可删除
            
            const categoryIndex = testData.categoryToDeleteIndex % createdCategories.length;
            const categoryToDelete = createdCategories[categoryIndex];
            const categoryData = testData.categories[categoryIndex];

            // 计算预期删除的数据量
            const expectedDeletedSubcategories = categoryData.subcategories.length;
            const expectedDeletedBookmarks = categoryData.subcategories.reduce(
              (sum, sub) => sum + sub.bookmarks.length, 0
            );

            // 执行删除操作
            const deleteResult = service.deleteCategory(categoryToDelete.id);

            // 属性验证1: 删除操作应该返回正确的删除信息
            if (!deleteResult.deletedCategory) {
              throw new Error(`Category ${categoryToDelete.id} should be deleted but was not found`);
            }

            if (deleteResult.deletedCategory.id !== categoryToDelete.id) {
              throw new Error(
                `Deleted category ID mismatch: expected ${categoryToDelete.id}, got ${deleteResult.deletedCategory.id}`
              );
            }

            // 属性验证2: 应该删除正确数量的子分类
            if (deleteResult.deletedSubcategories.length !== expectedDeletedSubcategories) {
              throw new Error(
                `Expected to delete ${expectedDeletedSubcategories} subcategories, ` +
                `but deleted ${deleteResult.deletedSubcategories.length}`
              );
            }

            // 属性验证3: 应该删除正确数量的书签
            if (deleteResult.deletedBookmarks.length !== expectedDeletedBookmarks) {
              throw new Error(
                `Expected to delete ${expectedDeletedBookmarks} bookmarks, ` +
                `but deleted ${deleteResult.deletedBookmarks.length}`
              );
            }

            // 属性验证4: 分类应该从系统中完全移除
            const remainingCategories = service.getAllCategories();
            const foundDeletedCategory = remainingCategories.find(c => c.id === categoryToDelete.id);
            if (foundDeletedCategory) {
              throw new Error(`Deleted category ${categoryToDelete.id} still exists in system`);
            }

            // 属性验证5: 所有子分类应该从系统中完全移除
            const remainingSubcategories = service.getAllSubcategories();
            for (const deletedSubcategory of deleteResult.deletedSubcategories) {
              const foundDeletedSubcategory = remainingSubcategories.find(s => s.id === deletedSubcategory.id);
              if (foundDeletedSubcategory) {
                throw new Error(`Deleted subcategory ${deletedSubcategory.id} still exists in system`);
              }
            }

            // 属性验证6: 所有书签应该从系统中完全移除
            const remainingBookmarks = service.getAllBookmarks();
            for (const deletedBookmark of deleteResult.deletedBookmarks) {
              const foundDeletedBookmark = remainingBookmarks.find(b => b.id === deletedBookmark.id);
              if (foundDeletedBookmark) {
                throw new Error(`Deleted bookmark ${deletedBookmark.id} still exists in system`);
              }
            }

            // 属性验证7: 不应该有孤立的子分类（属于已删除分类的子分类）
            for (const subcategory of remainingSubcategories) {
              if (subcategory.categoryId === categoryToDelete.id) {
                throw new Error(
                  `Orphaned subcategory ${subcategory.id} still references deleted category ${categoryToDelete.id}`
                );
              }
            }

            // 属性验证8: 不应该有孤立的书签（属于已删除子分类的书签）
            const deletedSubcategoryIds = new Set(deleteResult.deletedSubcategories.map(s => s.id));
            for (const bookmark of remainingBookmarks) {
              if (deletedSubcategoryIds.has(bookmark.subcategoryId)) {
                throw new Error(
                  `Orphaned bookmark ${bookmark.id} still references deleted subcategory ${bookmark.subcategoryId}`
                );
              }
            }

            // 属性验证9: 验证最终数据量的一致性
            const finalCategoryCount = service.getAllCategories().length;
            const finalSubcategoryCount = service.getAllSubcategories().length;
            const finalBookmarkCount = service.getAllBookmarks().length;

            if (finalCategoryCount !== initialCategoryCount - 1) {
              throw new Error(
                `Category count inconsistency: expected ${initialCategoryCount - 1}, got ${finalCategoryCount}`
              );
            }

            if (finalSubcategoryCount !== initialSubcategoryCount - expectedDeletedSubcategories) {
              throw new Error(
                `Subcategory count inconsistency: expected ${initialSubcategoryCount - expectedDeletedSubcategories}, ` +
                `got ${finalSubcategoryCount}`
              );
            }

            if (finalBookmarkCount !== initialBookmarkCount - expectedDeletedBookmarks) {
              throw new Error(
                `Bookmark count inconsistency: expected ${initialBookmarkCount - expectedDeletedBookmarks}, ` +
                `got ${finalBookmarkCount}`
              );
            }

          } finally {
            service.clear();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should cascade delete bookmarks when deleting a subcategory', () => {
    fc.assert(
      fc.property(
        // 生成子分类和书签结构
        fc.record({
          userId: fc.uuid(),
          category: fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
            subcategories: fc.array(
              fc.record({
                name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
                bookmarks: fc.array(
                  fc.record({
                    title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
                    url: fc.webUrl()
                  }),
                  { minLength: 0, maxLength: 5 }
                )
              }),
              { minLength: 1, maxLength: 3 }
            )
          }),
          subcategoryToDeleteIndex: fc.integer({ min: 0, max: 10 })
        }),
        (testData) => {
          const service = new MockCascadeDeleteService();

          try {
            // 创建分类
            const category = service.addCategory(testData.userId, testData.category.name);
            const createdSubcategories: MockSubcategory[] = [];

            // 创建子分类和书签
            for (const subcategoryData of testData.category.subcategories) {
              const subcategory = service.addSubcategory(category.id, subcategoryData.name);
              createdSubcategories.push(subcategory);

              for (const bookmarkData of subcategoryData.bookmarks) {
                service.addBookmark(subcategory.id, bookmarkData.title, bookmarkData.url);
              }
            }

            // 记录删除前的状态
            const initialSubcategoryCount = service.getAllSubcategories().length;
            const initialBookmarkCount = service.getAllBookmarks().length;

            // 选择要删除的子分类
            const subcategoryIndex = testData.subcategoryToDeleteIndex % createdSubcategories.length;
            const subcategoryToDelete = createdSubcategories[subcategoryIndex];
            const subcategoryData = testData.category.subcategories[subcategoryIndex];
            const expectedDeletedBookmarksCount = subcategoryData.bookmarks.length;

            // 执行删除操作
            const deleteResult = service.deleteSubcategory(subcategoryToDelete.id);

            // 属性验证1: 删除操作应该返回正确的删除信息
            if (!deleteResult.deletedSubcategory) {
              throw new Error(`Subcategory ${subcategoryToDelete.id} should be deleted but was not found`);
            }

            if (deleteResult.deletedSubcategory.id !== subcategoryToDelete.id) {
              throw new Error(
                `Deleted subcategory ID mismatch: expected ${subcategoryToDelete.id}, ` +
                `got ${deleteResult.deletedSubcategory.id}`
              );
            }

            // 属性验证2: 应该删除正确数量的书签
            if (deleteResult.deletedBookmarks.length !== expectedDeletedBookmarksCount) {
              throw new Error(
                `Expected to delete ${expectedDeletedBookmarksCount} bookmarks, ` +
                `but deleted ${deleteResult.deletedBookmarks.length}`
              );
            }

            // 属性验证3: 子分类应该从系统中完全移除
            const remainingSubcategories = service.getAllSubcategories();
            const foundDeletedSubcategory = remainingSubcategories.find(s => s.id === subcategoryToDelete.id);
            if (foundDeletedSubcategory) {
              throw new Error(`Deleted subcategory ${subcategoryToDelete.id} still exists in system`);
            }

            // 属性验证4: 所有书签应该从系统中完全移除
            const remainingBookmarks = service.getAllBookmarks();
            for (const deletedBookmark of deleteResult.deletedBookmarks) {
              const foundDeletedBookmark = remainingBookmarks.find(b => b.id === deletedBookmark.id);
              if (foundDeletedBookmark) {
                throw new Error(`Deleted bookmark ${deletedBookmark.id} still exists in system`);
              }
            }

            // 属性验证5: 不应该有孤立的书签
            for (const bookmark of remainingBookmarks) {
              if (bookmark.subcategoryId === subcategoryToDelete.id) {
                throw new Error(
                  `Orphaned bookmark ${bookmark.id} still references deleted subcategory ${subcategoryToDelete.id}`
                );
              }
            }

            // 属性验证6: 验证最终数据量的一致性
            const finalSubcategoryCount = service.getAllSubcategories().length;
            const finalBookmarkCount = service.getAllBookmarks().length;

            if (finalSubcategoryCount !== initialSubcategoryCount - 1) {
              throw new Error(
                `Subcategory count inconsistency: expected ${initialSubcategoryCount - 1}, got ${finalSubcategoryCount}`
              );
            }

            if (finalBookmarkCount !== initialBookmarkCount - expectedDeletedBookmarksCount) {
              throw new Error(
                `Bookmark count inconsistency: expected ${initialBookmarkCount - expectedDeletedBookmarksCount}, ` +
                `got ${finalBookmarkCount}`
              );
            }

            // 属性验证7: 父分类应该仍然存在且未受影响
            const remainingCategories = service.getAllCategories();
            const parentCategory = remainingCategories.find(c => c.id === category.id);
            if (!parentCategory) {
              throw new Error(`Parent category ${category.id} should not be affected by subcategory deletion`);
            }

          } finally {
            service.clear();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle multiple cascade deletions correctly', () => {
    fc.assert(
      fc.property(
        // 生成多个删除操作的序列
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
                      title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
                      url: fc.webUrl()
                    }),
                    { minLength: 0, maxLength: 2 }
                  )
                }),
                { minLength: 0, maxLength: 2 }
              )
            }),
            { minLength: 2, maxLength: 4 }
          ),
          deletionSequence: fc.array(
            fc.integer({ min: 0, max: 10 }), // 分类索引序列
            { minLength: 1, maxLength: 3 }
          )
        }),
        (testData) => {
          const service = new MockCascadeDeleteService();
          const createdCategories: MockCategory[] = [];

          try {
            // 创建完整的数据结构
            for (const categoryData of testData.categories) {
              const category = service.addCategory(testData.userId, categoryData.name);
              createdCategories.push(category);

              for (const subcategoryData of categoryData.subcategories) {
                const subcategory = service.addSubcategory(category.id, subcategoryData.name);

                for (const bookmarkData of subcategoryData.bookmarks) {
                  service.addBookmark(subcategory.id, bookmarkData.title, bookmarkData.url);
                }
              }
            }

            // 执行删除序列
            const deletedCategoryIds = new Set<string>();
            
            for (const deletionIndex of testData.deletionSequence) {
              const remainingCategories = createdCategories.filter(c => !deletedCategoryIds.has(c.id));
              if (remainingCategories.length === 0) break;

              const categoryIndex = deletionIndex % remainingCategories.length;
              const categoryToDelete = remainingCategories[categoryIndex];

              // 记录删除前的状态
              const beforeCategories = service.getAllCategories();
              const beforeSubcategories = service.getAllSubcategories();
              const beforeBookmarks = service.getAllBookmarks();

              // 执行删除
              const deleteResult = service.deleteCategory(categoryToDelete.id);
              deletedCategoryIds.add(categoryToDelete.id);

              // 属性验证1: 删除后不应该有孤立数据
              const afterCategories = service.getAllCategories();
              const afterSubcategories = service.getAllSubcategories();
              const afterBookmarks = service.getAllBookmarks();

              // 检查没有孤立的子分类
              for (const subcategory of afterSubcategories) {
                const parentExists = afterCategories.find(c => c.id === subcategory.categoryId);
                if (!parentExists) {
                  throw new Error(
                    `Orphaned subcategory ${subcategory.id} references non-existent category ${subcategory.categoryId}`
                  );
                }
              }

              // 检查没有孤立的书签
              for (const bookmark of afterBookmarks) {
                const subcategoryExists = afterSubcategories.find(s => s.id === bookmark.subcategoryId);
                if (!subcategoryExists) {
                  throw new Error(
                    `Orphaned bookmark ${bookmark.id} references non-existent subcategory ${bookmark.subcategoryId}`
                  );
                }
              }

              // 属性验证2: 数据量应该正确减少
              const expectedCategoryDecrease = 1;
              const expectedSubcategoryDecrease = deleteResult.deletedSubcategories.length;
              const expectedBookmarkDecrease = deleteResult.deletedBookmarks.length;

              if (afterCategories.length !== beforeCategories.length - expectedCategoryDecrease) {
                throw new Error(
                  `Category count mismatch after deletion: expected ${beforeCategories.length - expectedCategoryDecrease}, ` +
                  `got ${afterCategories.length}`
                );
              }

              if (afterSubcategories.length !== beforeSubcategories.length - expectedSubcategoryDecrease) {
                throw new Error(
                  `Subcategory count mismatch after deletion: expected ${beforeSubcategories.length - expectedSubcategoryDecrease}, ` +
                  `got ${afterSubcategories.length}`
                );
              }

              if (afterBookmarks.length !== beforeBookmarks.length - expectedBookmarkDecrease) {
                throw new Error(
                  `Bookmark count mismatch after deletion: expected ${beforeBookmarks.length - expectedBookmarkDecrease}, ` +
                  `got ${afterBookmarks.length}`
                );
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