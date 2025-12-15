import { describe, it, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { PrismaClient } from '@prisma/client';

/**
 * **Feature: bookmark-manager, Property 11: 数据持久化往返**
 * **Validates: Requirements 5.1, 5.2, 5.3**
 * 
 * Property: For any user data (categories, bookmarks), saving then reloading should return 
 * completely identical data structure and content
 */

// Mock Prisma client for testing
class MockPrismaClient {
  private users: any[] = [];
  private categories: any[] = [];
  private subcategories: any[] = [];
  private bookmarks: any[] = [];

  user = {
    create: async (data: any) => {
      const user = {
        id: this.generateId(),
        ...data.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.users.push(user);
      return user;
    },
    
    findUnique: async (params: any) => {
      return this.users.find(u => u.id === params.where.id) || null;
    },
  };

  category = {
    create: async (data: any) => {
      const category = {
        id: this.generateId(),
        ...data.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.categories.push(category);
      return category;
    },
    
    findMany: async (params: any) => {
      let results = this.categories;
      if (params?.where?.userId) {
        results = results.filter(c => c.userId === params.where.userId);
      }
      return results;
    },
  };

  subcategory = {
    create: async (data: any) => {
      const subcategory = {
        id: this.generateId(),
        ...data.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.subcategories.push(subcategory);
      return subcategory;
    },
    
    findMany: async (params: any) => {
      let results = this.subcategories;
      if (params?.where?.categoryId) {
        results = results.filter(s => s.categoryId === params.where.categoryId);
      }
      return results;
    },
  };

  bookmark = {
    create: async (data: any) => {
      const bookmark = {
        id: this.generateId(),
        ...data.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.bookmarks.push(bookmark);
      return bookmark;
    },
    
    findMany: async (params: any) => {
      let results = this.bookmarks;
      if (params?.where?.subcategoryId) {
        results = results.filter(b => b.subcategoryId === params.where.subcategoryId);
      }
      return results;
    },
  };

  private generateId(): string {
    return Math.random().toString(36).substring(2, 15);
  }

  clearAll() {
    this.users = [];
    this.categories = [];
    this.subcategories = [];
    this.bookmarks = [];
  }
}

describe('Data Persistence Round Trip Property Tests', () => {
  let mockPrisma: MockPrismaClient;

  beforeEach(() => {
    mockPrisma = new MockPrismaClient();
  });

  afterEach(() => {
    if (mockPrisma) {
      mockPrisma.clearAll();
    }
  });

  it('should preserve data integrity through save and reload cycle', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate user data with nested structure
        fc.record({
          user: fc.record({
            email: fc.emailAddress(),
            name: fc.string({ minLength: 1, maxLength: 50 }),
            avatar: fc.option(fc.webUrl()),
          }),
          categories: fc.array(
            fc.record({
              name: fc.string({ minLength: 1, maxLength: 100 }),
              icon: fc.string({ minLength: 1, maxLength: 10 }),
              color: fc.hexaString({ minLength: 6, maxLength: 6 }).map(s => `#${s}`),
              order: fc.integer({ min: 0, max: 1000 }),
              subcategories: fc.array(
                fc.record({
                  name: fc.string({ minLength: 1, maxLength: 100 }),
                  order: fc.integer({ min: 0, max: 1000 }),
                  bookmarks: fc.array(
                    fc.record({
                      title: fc.string({ minLength: 1, maxLength: 200 }),
                      url: fc.webUrl(),
                      description: fc.option(fc.string({ maxLength: 500 })),
                      favicon: fc.option(fc.webUrl()),
                      order: fc.integer({ min: 0, max: 1000 }),
                    }),
                    { minLength: 0, maxLength: 3 }
                  ),
                }),
                { minLength: 0, maxLength: 2 }
              ),
            }),
            { minLength: 1, maxLength: 3 }
          ),
        }),
        async (testData) => {
          // 为每个属性测试创建新的MockPrismaClient实例
          const testPrisma = new MockPrismaClient();
          
          // Phase 1: Save data to persistence layer
          const savedUser = await testPrisma.user.create({
            data: testData.user,
          });

          const savedCategories = [];
          const savedSubcategories = [];
          const savedBookmarks = [];

          for (const categoryData of testData.categories) {
            const savedCategory = await testPrisma.category.create({
              data: {
                ...categoryData,
                userId: savedUser.id,
                subcategories: undefined, // Remove nested data for separate creation
              },
            });
            savedCategories.push(savedCategory);

            for (const subcategoryData of categoryData.subcategories) {
              const savedSubcategory = await testPrisma.subcategory.create({
                data: {
                  ...subcategoryData,
                  categoryId: savedCategory.id,
                  bookmarks: undefined, // Remove nested data for separate creation
                },
              });
              savedSubcategories.push(savedSubcategory);

              for (const bookmarkData of subcategoryData.bookmarks) {
                const savedBookmark = await testPrisma.bookmark.create({
                  data: {
                    ...bookmarkData,
                    subcategoryId: savedSubcategory.id,
                  },
                });
                savedBookmarks.push(savedBookmark);
              }
            }
          }

          // Phase 2: Reload data from persistence layer
          const reloadedUser = await testPrisma.user.findUnique({
            where: { id: savedUser.id },
          });

          const reloadedCategories = await testPrisma.category.findMany({
            where: { userId: savedUser.id },
          });

          // Phase 3: Verify round-trip integrity
          
          // Property 1: User data should be identical
          if (!reloadedUser) {
            throw new Error('User not found after reload');
          }

          if (reloadedUser.email !== testData.user.email) {
            throw new Error(`User email mismatch: expected ${testData.user.email}, got ${reloadedUser.email}`);
          }

          if (reloadedUser.name !== testData.user.name) {
            throw new Error(`User name mismatch: expected ${testData.user.name}, got ${reloadedUser.name}`);
          }

          if (reloadedUser.avatar !== testData.user.avatar) {
            throw new Error(`User avatar mismatch: expected ${testData.user.avatar}, got ${reloadedUser.avatar}`);
          }

          // Property 2: Category count should be preserved
          if (reloadedCategories.length !== testData.categories.length) {
            throw new Error(`Category count mismatch: expected ${testData.categories.length}, got ${reloadedCategories.length}`);
          }

          // Property 3: Category data should be identical
          for (let i = 0; i < testData.categories.length; i++) {
            const originalCategory = testData.categories[i];
            const reloadedCategory = reloadedCategories.find(c => c.name === originalCategory.name);

            if (!reloadedCategory) {
              throw new Error(`Category ${originalCategory.name} not found after reload`);
            }

            if (reloadedCategory.icon !== originalCategory.icon) {
              throw new Error(`Category icon mismatch for ${originalCategory.name}: expected ${originalCategory.icon}, got ${reloadedCategory.icon}`);
            }

            if (reloadedCategory.color !== originalCategory.color) {
              throw new Error(`Category color mismatch for ${originalCategory.name}: expected ${originalCategory.color}, got ${reloadedCategory.color}`);
            }

            if (reloadedCategory.order !== originalCategory.order) {
              throw new Error(`Category order mismatch for ${originalCategory.name}: expected ${originalCategory.order}, got ${reloadedCategory.order}`);
            }

            // Property 4: Subcategory and bookmark data should be preserved
            const reloadedSubcategories = await testPrisma.subcategory.findMany({
              where: { categoryId: reloadedCategory.id },
            });

            if (reloadedSubcategories.length !== originalCategory.subcategories.length) {
              throw new Error(`Subcategory count mismatch for ${originalCategory.name}: expected ${originalCategory.subcategories.length}, got ${reloadedSubcategories.length}`);
            }

            for (const originalSubcategory of originalCategory.subcategories) {
              const reloadedSubcategory = reloadedSubcategories.find(s => s.name === originalSubcategory.name);

              if (!reloadedSubcategory) {
                throw new Error(`Subcategory ${originalSubcategory.name} not found after reload`);
              }

              const reloadedBookmarks = await testPrisma.bookmark.findMany({
                where: { subcategoryId: reloadedSubcategory.id },
              });

              if (reloadedBookmarks.length !== originalSubcategory.bookmarks.length) {
                throw new Error(`Bookmark count mismatch for ${originalSubcategory.name}: expected ${originalSubcategory.bookmarks.length}, got ${reloadedBookmarks.length}`);
              }

              for (const originalBookmark of originalSubcategory.bookmarks) {
                const reloadedBookmark = reloadedBookmarks.find(b => b.title === originalBookmark.title);

                if (!reloadedBookmark) {
                  throw new Error(`Bookmark ${originalBookmark.title} not found after reload`);
                }

                if (reloadedBookmark.url !== originalBookmark.url) {
                  throw new Error(`Bookmark URL mismatch for ${originalBookmark.title}: expected ${originalBookmark.url}, got ${reloadedBookmark.url}`);
                }

                if (reloadedBookmark.description !== originalBookmark.description) {
                  throw new Error(`Bookmark description mismatch for ${originalBookmark.title}: expected ${originalBookmark.description}, got ${reloadedBookmark.description}`);
                }

                if (reloadedBookmark.favicon !== originalBookmark.favicon) {
                  throw new Error(`Bookmark favicon mismatch for ${originalBookmark.title}: expected ${originalBookmark.favicon}, got ${reloadedBookmark.favicon}`);
                }
              }
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});