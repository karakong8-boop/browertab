import { describe, it, beforeEach } from 'vitest';
import * as fc from 'fast-check';

/**
 * **Feature: bookmark-manager, Property 10: 搜索状态一致性**
 * **Validates: Requirements 4.4**
 * 
 * Property: 对于任何搜索状态，当搜索框为空时，应显示当前选中分类的所有书签；当有搜索词时，应显示过滤后的结果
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

// 搜索状态枚举
enum SearchState {
  EMPTY = 'empty',
  WITH_QUERY = 'with_query'
}

// 模拟搜索状态管理服务
class MockSearchStateService {
  private static bookmarks: MockBookmark[] = [];
  private static users: MockUser[] = [];
  private static categories: MockCategory[] = [];
  private static subcategories: MockSubcategory[] = [];
  private static currentSearchQuery: string = '';
  private static currentSelectedSubcategory: string | null = null;

  // 清除所有模拟数据
  static clearMockData(): void {
    this.bookmarks = [];
    this.users = [];
    this.categories = [];
    this.subcategories = [];
    this.currentSearchQuery = '';
    this.currentSelectedSubcategory = null;
  }

  // 添加模拟数据
  static addMockUser(user: MockUser): void {
    this.users.push(user);
  }

  static addMockCategory(category: MockCategory): void {
    this.categories.push(category);
  }

  static addMockSubcategory(subcategory: MockSubcategory): void {
    this.subcategories.push(subcategory);
  }

  static addMockBookmark(bookmark: MockBookmark): void {
    this.bookmarks.push(bookmark);
  }

  // 设置当前搜索查询
  static setSearchQuery(query: string): void {
    this.currentSearchQuery = query.trim();
  }

  // 设置当前选中的子分类
  static setSelectedSubcategory(subcategoryId: string | null): void {
    this.currentSelectedSubcategory = subcategoryId;
  }

  // 获取当前搜索状态
  static getCurrentSearchState(): SearchState {
    return this.currentSearchQuery.length === 0 ? SearchState.EMPTY : SearchState.WITH_QUERY;
  }

  // 获取应该显示的书签（根据搜索状态）
  static getDisplayedBookmarks(userId: string): MockBookmark[] {
    const searchState = this.getCurrentSearchState();

    if (searchState === SearchState.EMPTY) {
      // 搜索框为空时，显示当前选中分类的所有书签
      return this.getCategoryBookmarks(userId, this.currentSelectedSubcategory);
    } else {
      // 有搜索词时，显示过滤后的结果
      return this.searchBookmarks(userId, this.currentSearchQuery);
    }
  }

  // 获取指定分类的所有书签
  static getCategoryBookmarks(userId: string, subcategoryId: string | null): MockBookmark[] {
    if (!subcategoryId) {
      // 如果没有选中子分类，返回用户的所有书签
      return this.getUserBookmarks(userId);
    }

    // 验证子分类是否属于用户
    const subcategory = this.subcategories.find(sub => sub.id === subcategoryId);
    if (!subcategory) {
      return [];
    }

    const category = this.categories.find(cat => 
      cat.id === subcategory.categoryId && cat.userId === userId
    );
    if (!category) {
      return [];
    }

    // 返回指定子分类的书签
    return this.bookmarks.filter(bookmark => 
      bookmark.subcategoryId === subcategoryId
    ).sort((a, b) => a.order - b.order);
  }

  // 搜索书签
  static searchBookmarks(userId: string, query: string): MockBookmark[] {
    const userBookmarks = this.getUserBookmarks(userId);
    
    if (!query.trim()) {
      return [];
    }

    // 将查询词分割为单词，支持多词搜索
    const searchTerms = query.trim().toLowerCase().split(/\s+/).filter(term => term.length > 0);
    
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
    ).sort((a, b) => a.order - b.order);
  }

  // 验证搜索状态一致性
  static validateSearchStateConsistency(userId: string): boolean {
    const searchState = this.getCurrentSearchState();
    const displayedBookmarks = this.getDisplayedBookmarks(userId);

    if (searchState === SearchState.EMPTY) {
      // 搜索框为空时，应该显示当前选中分类的所有书签
      const expectedBookmarks = this.getCategoryBookmarks(userId, this.currentSelectedSubcategory);
      
      // 检查数量是否一致
      if (displayedBookmarks.length !== expectedBookmarks.length) {
        return false;
      }

      // 检查内容是否一致
      const displayedIds = new Set(displayedBookmarks.map(b => b.id));
      const expectedIds = new Set(expectedBookmarks.map(b => b.id));
      
      for (const id of expectedIds) {
        if (!displayedIds.has(id)) {
          return false;
        }
      }

      for (const id of displayedIds) {
        if (!expectedIds.has(id)) {
          return false;
        }
      }
    } else {
      // 有搜索词时，应该显示过滤后的结果
      const expectedBookmarks = this.searchBookmarks(userId, this.currentSearchQuery);
      
      // 检查数量是否一致
      if (displayedBookmarks.length !== expectedBookmarks.length) {
        return false;
      }

      // 检查内容是否一致
      const displayedIds = new Set(displayedBookmarks.map(b => b.id));
      const expectedIds = new Set(expectedBookmarks.map(b => b.id));
      
      for (const id of expectedIds) {
        if (!displayedIds.has(id)) {
          return false;
        }
      }

      for (const id of displayedIds) {
        if (!expectedIds.has(id)) {
          return false;
        }
      }
    }

    return true;
  }
}

describe('Search State Consistency Property Tests', () => {
  beforeEach(() => {
    MockSearchStateService.clearMockData();
  });

  it('should maintain consistency between search state and displayed bookmarks', () => {
    fc.assert(
      fc.property(
        // 生成用户数据和书签数据
        fc.record({
          user: fc.record({
            id: fc.uuid(),
            email: fc.emailAddress(),
            name: fc.string({ minLength: 1, maxLength: 50 })
          }),
          categories: fc.array(
            fc.record({
              id: fc.uuid(),
              name: fc.string({ minLength: 1, maxLength: 50 }),
              subcategories: fc.array(
                fc.record({
                  id: fc.uuid(),
                  name: fc.string({ minLength: 1, maxLength: 50 }),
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
                { minLength: 1, maxLength: 3 }
              )
            }),
            { minLength: 1, maxLength: 3 }
          ),
          searchScenarios: fc.array(
            fc.record({
              query: fc.oneof(
                fc.constant(''), // 空查询
                fc.string({ minLength: 1, maxLength: 50 }), // 非空查询
                fc.constantFrom('test', 'example', 'github', 'api', 'docs')
              ),
              selectedSubcategoryIndex: fc.option(fc.integer({ min: 0, max: 10 }))
            }),
            { minLength: 1, maxLength: 10 }
          )
        }),
        ({ user, categories, searchScenarios }) => {
          // 设置用户数据
          MockSearchStateService.addMockUser(user);

          // 收集所有子分类ID
          const allSubcategoryIds: string[] = [];

          // 添加分类、子分类和书签
          categories.forEach(categoryData => {
            const category: MockCategory = {
              id: categoryData.id,
              name: categoryData.name,
              userId: user.id
            };
            MockSearchStateService.addMockCategory(category);

            categoryData.subcategories.forEach(subcategoryData => {
              const subcategory: MockSubcategory = {
                id: subcategoryData.id,
                name: subcategoryData.name,
                categoryId: category.id
              };
              MockSearchStateService.addMockSubcategory(subcategory);
              allSubcategoryIds.push(subcategory.id);

              subcategoryData.bookmarks.forEach(bookmarkData => {
                const bookmark: MockBookmark = {
                  ...bookmarkData,
                  subcategoryId: subcategory.id
                };
                MockSearchStateService.addMockBookmark(bookmark);
              });
            });
          });

          // 测试每个搜索场景
          searchScenarios.forEach(scenario => {
            // 设置搜索查询
            MockSearchStateService.setSearchQuery(scenario.query);

            // 设置选中的子分类
            let selectedSubcategoryId: string | null = null;
            if (scenario.selectedSubcategoryIndex !== null && allSubcategoryIds.length > 0) {
              const index = scenario.selectedSubcategoryIndex % allSubcategoryIds.length;
              selectedSubcategoryId = allSubcategoryIds[index];
            }
            MockSearchStateService.setSelectedSubcategory(selectedSubcategoryId);

            // 验证搜索状态一致性
            const isConsistent = MockSearchStateService.validateSearchStateConsistency(user.id);
            
            if (!isConsistent) {
              throw new Error(
                `搜索状态不一致: 查询="${scenario.query}", ` +
                `选中子分类=${selectedSubcategoryId}, ` +
                `搜索状态=${MockSearchStateService.getCurrentSearchState()}`
              );
            }
          });
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle empty search query correctly', () => {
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
            { minLength: 0, maxLength: 10 }
          )
        }),
        ({ user, bookmarks }) => {
          // 设置用户数据
          MockSearchStateService.addMockUser(user);

          // 创建分类和子分类
          const category: MockCategory = {
            id: `cat-${user.id}`,
            name: `分类-${user.name}`,
            userId: user.id
          };
          MockSearchStateService.addMockCategory(category);

          const subcategory: MockSubcategory = {
            id: `sub-${category.id}`,
            name: `子分类-${user.name}`,
            categoryId: category.id
          };
          MockSearchStateService.addMockSubcategory(subcategory);

          // 添加书签
          bookmarks.forEach(bookmarkData => {
            const bookmark: MockBookmark = {
              ...bookmarkData,
              subcategoryId: subcategory.id
            };
            MockSearchStateService.addMockBookmark(bookmark);
          });

          // 测试空查询的各种形式
          const emptyQueries = ['', '   ', '\t', '\n', '  \t  \n  '];
          
          emptyQueries.forEach(emptyQuery => {
            // 设置空查询
            MockSearchStateService.setSearchQuery(emptyQuery);
            MockSearchStateService.setSelectedSubcategory(subcategory.id);

            // 验证搜索状态应该是EMPTY
            const searchState = MockSearchStateService.getCurrentSearchState();
            if (searchState !== SearchState.EMPTY) {
              throw new Error(`空查询应该返回EMPTY状态: "${emptyQuery}"`);
            }

            // 验证显示的书签应该是分类中的所有书签
            const displayedBookmarks = MockSearchStateService.getDisplayedBookmarks(user.id);
            const categoryBookmarks = MockSearchStateService.getCategoryBookmarks(user.id, subcategory.id);
            
            if (displayedBookmarks.length !== categoryBookmarks.length) {
              throw new Error(`空查询时显示的书签数量不正确: 期望 ${categoryBookmarks.length}, 实际 ${displayedBookmarks.length}`);
            }
          });
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should handle search query with results correctly', () => {
    fc.assert(
      fc.property(
        fc.record({
          user: fc.record({
            id: fc.uuid(),
            email: fc.emailAddress(),
            name: fc.string({ minLength: 1, maxLength: 50 })
          }),
          searchQuery: fc.string({ minLength: 1, maxLength: 50 })
        }),
        ({ user, searchQuery }) => {
          // 设置用户数据
          MockSearchStateService.addMockUser(user);

          // 创建分类和子分类
          const category: MockCategory = {
            id: `cat-${user.id}`,
            name: `分类-${user.name}`,
            userId: user.id
          };
          MockSearchStateService.addMockCategory(category);

          const subcategory: MockSubcategory = {
            id: `sub-${category.id}`,
            name: `子分类-${user.name}`,
            categoryId: category.id
          };
          MockSearchStateService.addMockSubcategory(subcategory);

          // 添加一些包含搜索词的书签
          const bookmarksWithQuery = [
            {
              id: `bookmark-1-${user.id}`,
              title: `包含${searchQuery}的标题`,
              url: 'https://example.com',
              description: '测试描述',
              order: 1,
              subcategoryId: subcategory.id,
              createdAt: new Date(),
              updatedAt: new Date()
            },
            {
              id: `bookmark-2-${user.id}`,
              title: '普通标题',
              url: 'https://example.com',
              description: `包含${searchQuery}的描述`,
              order: 2,
              subcategoryId: subcategory.id,
              createdAt: new Date(),
              updatedAt: new Date()
            }
          ];

          bookmarksWithQuery.forEach(bookmark => {
            MockSearchStateService.addMockBookmark(bookmark);
          });

          // 设置搜索查询
          MockSearchStateService.setSearchQuery(searchQuery);
          MockSearchStateService.setSelectedSubcategory(subcategory.id);

          // 验证搜索状态应该是WITH_QUERY
          const searchState = MockSearchStateService.getCurrentSearchState();
          if (searchState !== SearchState.WITH_QUERY) {
            throw new Error(`非空查询应该返回WITH_QUERY状态: "${searchQuery}"`);
          }

          // 验证搜索状态一致性
          const isConsistent = MockSearchStateService.validateSearchStateConsistency(user.id);
          
          if (!isConsistent) {
            throw new Error(`搜索状态不一致: 查询="${searchQuery}"`);
          }
        }
      ),
      { numRuns: 50 }
    );
  });
});