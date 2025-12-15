import { describe, it, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import { UserDataService } from '../services/userDataService';
import { User, Category, Subcategory, Bookmark } from '../types';

/**
 * **Feature: bookmark-manager, Property 1: 用户数据隔离**
 * **Validates: Requirements 1.1**
 * 
 * Property: For any user, when accessing the system, only data belonging to that user should be displayed
 */

describe('User Data Isolation Property Tests', () => {
  beforeEach(() => {
    UserDataService.clearMockData();
  });

  it('should isolate user data - no user sees another users data', () => {
    fc.assert(
      fc.property(
        // Generate multiple users with their data
        fc.array(
          fc.record({
            user: fc.record({
              id: fc.uuid(),
              email: fc.emailAddress(),
              name: fc.string({ minLength: 1, maxLength: 50 }),
              avatar: fc.option(fc.webUrl()),
              createdAt: fc.date(),
              updatedAt: fc.date(),
            }),
            categories: fc.array(
              fc.record({
                id: fc.uuid(),
                name: fc.string({ minLength: 1, maxLength: 100 }),
                icon: fc.string({ minLength: 1, maxLength: 50 }),
                color: fc.hexaString({ minLength: 6, maxLength: 6 }).map(s => `#${s}`),
                order: fc.integer({ min: 0, max: 1000 }),
                subcategories: fc.array(
                  fc.record({
                    id: fc.uuid(),
                    name: fc.string({ minLength: 1, maxLength: 100 }),
                    order: fc.integer({ min: 0, max: 1000 }),
                    bookmarks: fc.array(
                      fc.record({
                        id: fc.uuid(),
                        title: fc.string({ minLength: 1, maxLength: 200 }),
                        url: fc.webUrl(),
                        description: fc.option(fc.string({ maxLength: 500 })),
                        favicon: fc.option(fc.webUrl()),
                        order: fc.integer({ min: 0, max: 1000 }),
                        createdAt: fc.date(),
                        updatedAt: fc.date(),
                      }),
                      { minLength: 0, maxLength: 5 }
                    ),
                    createdAt: fc.date(),
                    updatedAt: fc.date(),
                  }),
                  { minLength: 0, maxLength: 3 }
                ),
                createdAt: fc.date(),
                updatedAt: fc.date(),
              }),
              { minLength: 0, maxLength: 5 }
            ),
          }),
          { minLength: 2, maxLength: 5 } // At least 2 users to test isolation
        ),
        (usersWithData) => {
          // Setup: Add all users and their data to the mock service
          const allBookmarks: Bookmark[] = [];
          
          usersWithData.forEach(({ user, categories }) => {
            UserDataService.addMockUser(user);
            
            categories.forEach(category => {
              const categoryWithUserId: Category = {
                ...category,
                userId: user.id,
              };
              UserDataService.addMockCategory(categoryWithUserId);
              
              category.subcategories.forEach(subcategory => {
                const subcategoryWithCategoryId: Subcategory = {
                  ...subcategory,
                  categoryId: category.id,
                };
                
                subcategory.bookmarks.forEach(bookmark => {
                  const bookmarkWithSubcategoryId: Bookmark = {
                    ...bookmark,
                    subcategoryId: subcategory.id,
                  };
                  UserDataService.addMockBookmark(bookmarkWithSubcategoryId);
                  allBookmarks.push(bookmarkWithSubcategoryId);
                });
              });
            });
          });

          // Test: For each user, verify they only see their own data
          usersWithData.forEach(({ user, categories: expectedCategories }) => {
            const userData = UserDataService.getUserData(user.id);
            
            // Property 1: User should only see their own categories
            const userCategoryIds = expectedCategories.map(cat => cat.id);
            const returnedCategoryIds = userData.categories.map(cat => cat.id);
            
            // All returned categories should belong to this user
            userData.categories.forEach(category => {
              if (category.userId !== user.id) {
                throw new Error(`User ${user.id} received category ${category.id} belonging to user ${category.userId}`);
              }
            });
            
            // User should get exactly their categories (no more, no less)
            const expectedCategorySet = new Set(userCategoryIds);
            const returnedCategorySet = new Set(returnedCategoryIds);
            
            if (expectedCategorySet.size !== returnedCategorySet.size) {
              throw new Error(`User ${user.id} expected ${expectedCategorySet.size} categories but got ${returnedCategorySet.size}`);
            }
            
            userCategoryIds.forEach(id => {
              if (!returnedCategorySet.has(id)) {
                throw new Error(`User ${user.id} missing expected category ${id}`);
              }
            });
            
            // Property 2: User should only see bookmarks from their own categories
            const expectedBookmarkIds = expectedCategories.flatMap(cat =>
              cat.subcategories.flatMap(sub => sub.bookmarks.map(b => b.id))
            );
            const returnedBookmarkIds = userData.bookmarks.map(b => b.id);
            
            const expectedBookmarkSet = new Set(expectedBookmarkIds);
            const returnedBookmarkSet = new Set(returnedBookmarkIds);
            
            if (expectedBookmarkSet.size !== returnedBookmarkSet.size) {
              throw new Error(`User ${user.id} expected ${expectedBookmarkSet.size} bookmarks but got ${returnedBookmarkSet.size}`);
            }
            
            expectedBookmarkIds.forEach(id => {
              if (!returnedBookmarkSet.has(id)) {
                throw new Error(`User ${user.id} missing expected bookmark ${id}`);
              }
            });
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});