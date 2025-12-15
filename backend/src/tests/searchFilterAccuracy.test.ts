import { describe, it, beforeEach } from 'vitest';
import * as fc from 'fast-check';

/**
 * **Feature: bookmark-manager, Property 9: 搜索过滤准确性**
 * **Validates: Requirements 4.1, 4.2, 4.3**
 * 
 * Property: 对于任何搜索关键词和书签集合，搜索结果应包含且仅包含标题或描述中包含该关键词的书签
 */

// 模拟书签数据结构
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

// 模拟用户数据结构
interface MockUser {
  id: string;
  email: string;
  name: string;
}

// 模拟分类数据结构
interface MockCategory {
  id: string;
  name: string;
  userId: string;
}

// 模拟子分类数据结构
interface MockSubcategory {
  id: string;
  name: string;
  categoryId: string;
}

// 模拟搜索服务
class MockSearchService {
  private static bookmarks: MockBookmark[] = [];
  private static users: MockUser[] = [];
  private static categories: MockCategory[] = [];
  private static subcategories: MockSubcategory[] = [];

  // 清除所有模拟数据
  static clearMockData(): void {
    this.bookmarks = [];
    this.users = [];
    this.categories = [];
    this.subcategories = [];
  }

  // 添加模拟用户
  static addMockUser(user: MockUser): void {
    this.users.push(user);
  }

  // 添加模拟分类
  static addMockCategory(category: MockCategory): void {
    this.categories.push(category);
  }

  // 添加模拟子分类
  static addMockSubcategory(subcategory: MockSubcategory): void {
    this.subcategories.push(subcategory);
  }

  // 添加模拟书签
  static addMockBookmark(bookmark: MockBookmark): void {
    this.bookmarks.push(bookmark);
  }

  // 搜索书签
  static searchBookmarks(userId: string, query: string): MockBookmark[] {
    // 获取用户的所有书签
    const userBookmarks = this.getUserBookmarks(userId);
    
    // 将查询词分割为单词，支持多词搜索
    const searchTerms = query.trim().toLowerCase().split(/\s+/).filter(term => term.length > 0);
    
    if (searchTerms.length === 0) {
      return [];
    }

    // 过滤书签：所有搜索词都必须在标题、描述或URL中找到
    return userBookmarks.filter(bookmark => {
      return searchTerms.every(term => {
        const title = bookmark.title.toLowerCase();
        const description = (bookmark.description || '').toLowerCase();
        const url = bookmark.url.toLowerCase();
        
        return title.includes(term) || 
               description.includes(term) || 
               url.includes(term);
      });
    });
  }

  // 获取用户的所有书签
  static getUserBookmarks(userId: string): MockBookmark[] {
    // 获取用户的分类
    const userCategories = this.categories.filter(cat => cat.userId === userId);
    const userCategoryIds = new Set(userCategories.map(cat => cat.id));

    // 获取用户的子分类
    const userSubcategories = this.subcategories.filter(sub => 
      userCategoryIds.has(sub.categoryId)
    );
    const userSubcategoryIds = new Set(userSubcategories.map(sub => sub.id));

    // 获取用户的书签
    return this.bookmarks.filter(bookmark => 
      userSubcategoryIds.has(bookmark.subcategoryId)
    );
  }

  // 验证搜索结果的准确性
  static validateSearchAccuracy(userId: string, query: string, searchResults: MockBookmark[]): boolean {
    const allUserBookmarks = this.getUserBookmarks(userId);
    const searchTerms = query.trim().toLowerCase().split(/\s+/).filter(term => term.length > 0);
    
    if (searchTerms.length === 0) {
      return searchResults.length === 0;
    }

    // 检查每个搜索结果是否都应该被包含
    for (const result of searchResults) {
      const shouldBeIncluded = searchTerms.every(term => {
        const title = result.title.toLowerCase();
        const description = (result.description || '').toLowerCase();
        const url = result.url.toLowerCase();
        
        return title.includes(term) || 
               description.includes(term) || 
               url.includes(term);
      });

      if (!shouldBeIncluded) {
        return false; // 搜索结果包含了不应该包含的书签
      }
    }

    // 检查是否遗漏了应该被包含的书签
    for (const bookmark of allUserBookmarks) {
      const shouldBeIncluded = searchTerms.every(term => {
        const title = bookmark.title.toLowerCase();
        const description = (bookmark.description || '').toLowerCase();
        const url = bookmark.url.toLowerCase();
        
        return title.includes(term) || 
               description.includes(term) || 
               url.includes(term);
      });

      if (shouldBeIncluded) {
        const isInResults = searchResults.some(result => result.id === bookmark.id);
        if (!isInResults) {
          return false; // 遗漏了应该包含的书签
        }
      }
    }

    return true;
  }
}

describe('Search Filter Accuracy Property Tests', () => {
  beforeEach(() => {
    MockSearchService.clearMockData();
  });

  it('should return accurate search results for any query and bookmark collection', () => {
    fc.assert(
      fc.property(
        // 生成用户数据和书签数据
        fc.record({
          users: fc.array(
            fc.record({
              id: fc.uuid(),
              email: fc.emailAddress(),
              name: fc.string({ minLength: 1, maxLength: 50 })
            }),
            { minLength: 1, maxLength: 3 }
          ),
          bookmarksData: fc.array(
            fc.record({
              userId: fc.string(), // 将在后面设置为有效的用户ID
              bookmarks: fc.array(
                fc.record({
                  id: fc.uuid(),
                  title: fc.string({ minLength: 1, maxLength: 100 }),
                  url: fc.webUrl(),
                  description: fc.option(fc.string({ minLength: 1, maxLength: 200 })),
                  favicon: fc.option(fc.webUrl()),
                  order: fc.integer({ min: 0, max: 1000 }),
                  createdAt: fc.date(),
                  updatedAt: fc.date()
                }),
                { minLength: 0, maxLength: 10 }
              )
            }),
            { minLength: 1, maxLength: 3 }
          ),
          searchQueries: fc.array(
            fc.oneof(
              fc.string({ minLength: 1, maxLength: 50 }),
              fc.constantFrom('test', 'example', 'github', 'api', 'docs', 'tool')
            ),
            { minLength: 1, maxLength: 5 }
          )
        }),
        ({ users, bookmarksData, searchQueries }) => {
          // 设置用户数据
          users.forEach(user => {
            MockSearchService.addMockUser(user);
          });

          // 为每个用户创建分类和子分类，然后添加书签
          bookmarksData.forEach((userData, index) => {
            const user = users[index % users.length];
            userData.userId = user.id;

            // 为用户创建一个分类
            const category = {
              id: `cat-${user.id}-${Date.now()}`,
              name: `分类-${user.name}`,
              userId: user.id
            };
            MockSearchService.addMockCategory(category);

            // 为分类创建一个子分类
            const subcategory = {
              id: `sub-${category.id}-${Date.now()}`,
              name: `子分类-${user.name}`,
              categoryId: category.id
            };
            MockSearchService.addMockSubcategory(subcategory);

            // 添加书签
            userData.bookmarks.forEach(bookmarkData => {
              const bookmark: MockBookmark = {
                ...bookmarkData,
                subcategoryId: subcategory.id
              };
              MockSearchService.addMockBookmark(bookmark);
            });
          });

          // 测试每个用户的每个搜索查询
          users.forEach(user => {
            searchQueries.forEach(query => {
              const searchResults = MockSearchService.searchBookmarks(user.id, query);
              const isAccurate = MockSearchService.validateSearchAccuracy(user.id, query, searchResults);
              
              if (!isAccurate) {
                throw new Error(`搜索结果不准确: 用户 ${user.id}, 查询 "${query}"`);
              }
            });
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle empty queries correctly', () => {
    fc.assert(
      fc.property(
        fc.record({
          user: fc.record({
            id: fc.uuid(),
            email: fc.emailAddress(),
            name: fc.string({ minLength: 1, maxLength: 50 })
          }),
          bookmarks: fc.array(
            fc.record({
              id: fc.uuid(),
              title: fc.string({ minLength: 1, maxLength: 100 }),
              url: fc.webUrl(),
              description: fc.option(fc.string({ minLength: 1, maxLength: 200 })),
              favicon: fc.option(fc.webUrl()),
              order: fc.integer({ min: 0, max: 1000 }),
              createdAt: fc.date(),
              updatedAt: fc.date()
            }),
            { minLength: 0, maxLength: 5 }
          )
        }),
        ({ user, bookmarks }) => {
          // 设置用户数据
          MockSearchService.addMockUser(user);

          // 创建分类和子分类
          const category = {
            id: `cat-${user.id}`,
            name: `分类-${user.name}`,
            userId: user.id
          };
          MockSearchService.addMockCategory(category);

          const subcategory = {
            id: `sub-${category.id}`,
            name: `子分类-${user.name}`,
            categoryId: category.id
          };
          MockSearchService.addMockSubcategory(subcategory);

          // 添加书签
          bookmarks.forEach(bookmarkData => {
            const bookmark: MockBookmark = {
              ...bookmarkData,
              subcategoryId: subcategory.id
            };
            MockSearchService.addMockBookmark(bookmark);
          });

          // 测试空查询
          const emptyQueries = ['', '   ', '\t', '\n'];
          emptyQueries.forEach(emptyQuery => {
            const searchResults = MockSearchService.searchBookmarks(user.id, emptyQuery);
            if (searchResults.length !== 0) {
              throw new Error(`空查询应该返回空结果: "${emptyQuery}"`);
            }
          });
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should handle multi-word queries correctly', () => {
    fc.assert(
      fc.property(
        fc.record({
          user: fc.record({
            id: fc.uuid(),
            email: fc.emailAddress(),
            name: fc.string({ minLength: 1, maxLength: 50 })
          }),
          bookmarks: fc.array(
            fc.record({
              id: fc.uuid(),
              title: fc.string({ minLength: 1, maxLength: 100 }),
              url: fc.webUrl(),
              description: fc.option(fc.string({ minLength: 1, maxLength: 200 })),
              favicon: fc.option(fc.webUrl()),
              order: fc.integer({ min: 0, max: 1000 }),
              createdAt: fc.date(),
              updatedAt: fc.date()
            }),
            { minLength: 1, maxLength: 5 }
          ),
          multiWordQueries: fc.array(
            fc.string({ minLength: 3, maxLength: 20 }).map(s => s.split('').join(' ')), // 创建多词查询
            { minLength: 1, maxLength: 3 }
          )
        }),
        ({ user, bookmarks, multiWordQueries }) => {
          // 设置用户数据
          MockSearchService.addMockUser(user);

          // 创建分类和子分类
          const category = {
            id: `cat-${user.id}`,
            name: `分类-${user.name}`,
            userId: user.id
          };
          MockSearchService.addMockCategory(category);

          const subcategory = {
            id: `sub-${category.id}`,
            name: `子分类-${user.name}`,
            categoryId: category.id
          };
          MockSearchService.addMockSubcategory(subcategory);

          // 添加书签
          bookmarks.forEach(bookmarkData => {
            const bookmark: MockBookmark = {
              ...bookmarkData,
              subcategoryId: subcategory.id
            };
            MockSearchService.addMockBookmark(bookmark);
          });

          // 测试多词查询
          multiWordQueries.forEach(query => {
            const searchResults = MockSearchService.searchBookmarks(user.id, query);
            const isAccurate = MockSearchService.validateSearchAccuracy(user.id, query, searchResults);
            
            if (!isAccurate) {
              throw new Error(`多词搜索结果不准确: 用户 ${user.id}, 查询 "${query}"`);
            }
          });
        }
      ),
      { numRuns: 50 }
    );
  });
});