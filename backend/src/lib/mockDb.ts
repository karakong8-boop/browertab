// 内存数据库模拟，用于测试
interface User {
  id: string;
  email: string;
  name: string;
  password: string;
  avatar?: string;
  createdAt: Date;
  updatedAt: Date;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  userId: string;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

interface Subcategory {
  id: string;
  name: string;
  categoryId: string;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

interface Bookmark {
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

class MockDatabase {
  private users: User[] = [];
  private categories: Category[] = [];
  private subcategories: Subcategory[] = [];
  private bookmarks: Bookmark[] = [];

  // 生成UUID
  private generateId(): string {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  }

  // 用户操作
  user = {
    findUnique: async (params: { where: { id?: string; email?: string } }) => {
      const { id, email } = params.where;
      return this.users.find(user => 
        (id && user.id === id) || (email && user.email === email)
      ) || null;
    },

    create: async (params: { data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>, select?: any }) => {
      const now = new Date();
      const user: User = {
        id: this.generateId(),
        ...params.data,
        createdAt: now,
        updatedAt: now,
      };
      this.users.push(user);
      
      if (params.select) {
        const result: any = {};
        Object.keys(params.select).forEach(key => {
          if (params.select[key] && key in user) {
            result[key] = (user as any)[key];
          }
        });
        return result;
      }
      
      return user;
    },
  };

  // 分类操作
  category = {
    findMany: async (params?: { where?: { userId?: string } }) => {
      let result = this.categories;
      if (params?.where?.userId) {
        result = result.filter(cat => cat.userId === params.where!.userId);
      }
      return result;
    },

    create: async (params: { data: Omit<Category, 'id' | 'createdAt' | 'updatedAt'> }) => {
      const now = new Date();
      const category: Category = {
        id: this.generateId(),
        ...params.data,
        createdAt: now,
        updatedAt: now,
      };
      this.categories.push(category);
      return category;
    },

    update: async (params: { where: { id: string }, data: Partial<Category> }) => {
      const index = this.categories.findIndex(cat => cat.id === params.where.id);
      if (index === -1) throw new Error('Category not found');
      
      this.categories[index] = {
        ...this.categories[index],
        ...params.data,
        updatedAt: new Date(),
      };
      return this.categories[index];
    },

    delete: async (params: { where: { id: string } }) => {
      const index = this.categories.findIndex(cat => cat.id === params.where.id);
      if (index === -1) throw new Error('Category not found');
      
      const deleted = this.categories.splice(index, 1)[0];
      // 级联删除子分类和书签
      this.subcategories = this.subcategories.filter(sub => sub.categoryId !== deleted.id);
      const subcategoryIds = this.subcategories.filter(sub => sub.categoryId === deleted.id).map(sub => sub.id);
      this.bookmarks = this.bookmarks.filter(bookmark => !subcategoryIds.includes(bookmark.subcategoryId));
      
      return deleted;
    },
  };

  // 子分类操作
  subcategory = {
    findMany: async (params?: { where?: { categoryId?: string } }) => {
      let result = this.subcategories;
      if (params?.where?.categoryId) {
        result = result.filter(sub => sub.categoryId === params.where!.categoryId);
      }
      return result;
    },

    create: async (params: { data: Omit<Subcategory, 'id' | 'createdAt' | 'updatedAt'> }) => {
      const now = new Date();
      const subcategory: Subcategory = {
        id: this.generateId(),
        ...params.data,
        createdAt: now,
        updatedAt: now,
      };
      this.subcategories.push(subcategory);
      return subcategory;
    },
  };

  // 书签操作
  bookmark = {
    findMany: async (params?: { where?: { subcategoryId?: string } }) => {
      let result = this.bookmarks;
      if (params?.where?.subcategoryId) {
        result = result.filter(bookmark => bookmark.subcategoryId === params.where!.subcategoryId);
      }
      return result;
    },

    create: async (params: { data: Omit<Bookmark, 'id' | 'createdAt' | 'updatedAt'> }) => {
      const now = new Date();
      const bookmark: Bookmark = {
        id: this.generateId(),
        ...params.data,
        createdAt: now,
        updatedAt: now,
      };
      this.bookmarks.push(bookmark);
      return bookmark;
    },
  };
}

export const mockDb = new MockDatabase();