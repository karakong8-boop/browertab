import { User, Category, Bookmark } from '../types';

// Mock data service for testing user data isolation
// This will be replaced with actual database operations in later tasks
export class UserDataService {
  private static mockUsers: User[] = [];
  private static mockCategories: Category[] = [];
  private static mockBookmarks: Bookmark[] = [];

  static addMockUser(user: User): void {
    this.mockUsers.push(user);
  }

  static addMockCategory(category: Category): void {
    this.mockCategories.push(category);
  }

  static addMockBookmark(bookmark: Bookmark): void {
    this.mockBookmarks.push(bookmark);
  }

  static getUserData(userId: string): {
    categories: Category[];
    bookmarks: Bookmark[];
  } {
    const userCategories = this.mockCategories.filter(cat => cat.userId === userId);
    const userCategoryIds = userCategories.map(cat => cat.id);
    const userSubcategoryIds = userCategories.flatMap(cat => 
      cat.subcategories.map(sub => sub.id)
    );
    const userBookmarks = this.mockBookmarks.filter(bookmark => 
      userSubcategoryIds.includes(bookmark.subcategoryId)
    );

    return {
      categories: userCategories,
      bookmarks: userBookmarks,
    };
  }

  static clearMockData(): void {
    this.mockUsers = [];
    this.mockCategories = [];
    this.mockBookmarks = [];
  }
}