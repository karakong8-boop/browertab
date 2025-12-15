import { describe, it } from 'vitest';
import * as fc from 'fast-check';

/**
 * **Feature: bookmark-manager, Property 2: 分类层级管理**
 * **Validates: Requirements 1.2, 1.4**
 * 
 * Property: For any category operations (creating primary categories, creating subcategories), 
 * after the operation is completed, categories should be correctly added to the specified hierarchy, 
 * and hierarchical relationships should remain consistent
 */

// 模拟分类层级管理的数据结构
interface MockCategory {
  id: string;
  name: string;
  userId: string;
  subcategories: MockSubcategory[];
}

interface MockSubcategory {
  id: string;
  name: string;
  categoryId: string;
}

// 模拟分类管理服务
class MockCategoryService {
  private categories: MockCategory[] = [];
  private subcategories: MockSubcategory[] = [];

  createCategory(userId: string, name: string): MockCategory {
    // 检查同名分类
    const existing = this.categories.find(c => c.userId === userId && c.name === name);
    if (existing) {
      throw new Error('同名分类已存在');
    }

    const category: MockCategory = {
      id: `cat-${Date.now()}-${Math.random()}`,
      name,
      userId,
      subcategories: []
    };
    this.categories.push(category);
    return category;
  }

  createSubcategory(categoryId: string, name: string): MockSubcategory {
    const category = this.categories.find(c => c.id === categoryId);
    if (!category) {
      throw new Error('父分类不存在');
    }

    // 检查同名子分类
    const existing = this.subcategories.find(s => s.categoryId === categoryId && s.name === name);
    if (existing) {
      throw new Error('同名子分类已存在');
    }

    const subcategory: MockSubcategory = {
      id: `sub-${Date.now()}-${Math.random()}`,
      name,
      categoryId
    };
    this.subcategories.push(subcategory);
    category.subcategories.push(subcategory);
    return subcategory;
  }

  getCategoriesByUser(userId: string): MockCategory[] {
    return this.categories.filter(c => c.userId === userId);
  }

  getSubcategoriesByCategory(categoryId: string): MockSubcategory[] {
    return this.subcategories.filter(s => s.categoryId === categoryId);
  }

  clear() {
    this.categories = [];
    this.subcategories = [];
  }
}

describe('Category Hierarchy Management Property Tests', () => {

  it('should maintain hierarchy consistency for category operations', () => {
    fc.assert(
      fc.property(
        // 生成分类操作序列
        fc.record({
          userId: fc.uuid(),
          operations: fc.array(
            fc.oneof(
              // 创建分类操作
              fc.record({
                type: fc.constant('createCategory'),
                name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0)
              }),
              // 创建子分类操作
              fc.record({
                type: fc.constant('createSubcategory'),
                name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
                categoryIndex: fc.integer({ min: 0, max: 10 })
              })
            ),
            { minLength: 1, maxLength: 10 }
          )
        }),
        (testData) => {
          const service = new MockCategoryService();
          const createdCategories: MockCategory[] = [];

          try {
            // 执行操作序列
            for (const operation of testData.operations) {
              if (operation.type === 'createCategory') {
                try {
                  const category = service.createCategory(testData.userId, operation.name);
                  createdCategories.push(category);

                  // 属性验证1: 创建的分类应该属于正确的用户
                  if (category.userId !== testData.userId) {
                    throw new Error(`Category has wrong userId: expected ${testData.userId}, got ${category.userId}`);
                  }

                  // 属性验证2: 创建的分类应该有正确的名称
                  if (category.name !== operation.name) {
                    throw new Error(`Category name mismatch: expected ${operation.name}, got ${category.name}`);
                  }

                  // 属性验证3: 新创建的分类应该没有子分类
                  if (category.subcategories.length !== 0) {
                    throw new Error(`New category should have no subcategories, but has ${category.subcategories.length}`);
                  }
                } catch (error) {
                  // 忽略重复名称错误，这是预期的行为
                  if (error instanceof Error && error.message === '同名分类已存在') {
                    continue;
                  }
                  throw error;
                }

              } else if (operation.type === 'createSubcategory' && createdCategories.length > 0) {
                try {
                  // 类型安全检查
                  if ('categoryIndex' in operation) {
                    const categoryIndex = operation.categoryIndex % createdCategories.length;
                    const parentCategory = createdCategories[categoryIndex];

                    const subcategory = service.createSubcategory(parentCategory.id, operation.name);

                    // 属性验证4: 创建的子分类应该属于正确的父分类
                    if (subcategory.categoryId !== parentCategory.id) {
                      throw new Error(`Subcategory has wrong categoryId: expected ${parentCategory.id}, got ${subcategory.categoryId}`);
                    }

                    // 属性验证5: 创建的子分类应该有正确的名称
                    if (subcategory.name !== operation.name) {
                      throw new Error(`Subcategory name mismatch: expected ${operation.name}, got ${subcategory.name}`);
                    }

                    // 属性验证6: 父分类应该包含这个子分类
                    const updatedParent = service.getCategoriesByUser(testData.userId)
                      .find(c => c.id === parentCategory.id);
                    if (!updatedParent) {
                      throw new Error(`Parent category ${parentCategory.id} not found`);
                    }

                    const foundSubcategory = updatedParent.subcategories.find(s => s.id === subcategory.id);
                    if (!foundSubcategory) {
                      throw new Error(`Subcategory ${subcategory.id} not found in parent category`);
                    }
                  }
                } catch (error) {
                  // 忽略重复名称错误，这是预期的行为
                  if (error instanceof Error && error.message === '同名子分类已存在') {
                    continue;
                  }
                  throw error;
                }
              }
            }

            // 最终一致性验证
            const allUserCategories = service.getCategoriesByUser(testData.userId);

            // 属性验证7: 验证层级关系一致性
            for (const category of allUserCategories) {
              // 验证分类属于正确的用户
              if (category.userId !== testData.userId) {
                throw new Error(`Category ${category.id} has wrong userId in final check`);
              }

              // 验证每个子分类都正确关联到父分类
              for (const subcategory of category.subcategories) {
                if (subcategory.categoryId !== category.id) {
                  throw new Error(`Subcategory ${subcategory.id} has wrong categoryId: expected ${category.id}, got ${subcategory.categoryId}`);
                }

                // 验证子分类在服务中确实存在
                const subcategoriesInService = service.getSubcategoriesByCategory(category.id);
                const foundInService = subcategoriesInService.find(s => s.id === subcategory.id);
                if (!foundInService) {
                  throw new Error(`Subcategory ${subcategory.id} not found in service`);
                }
              }
            }

            // 属性验证8: 验证分类名称唯一性
            const categoryNames = allUserCategories.map(c => c.name);
            const uniqueNames = new Set(categoryNames);
            if (categoryNames.length !== uniqueNames.size) {
              throw new Error('Categories should have unique names within user scope');
            }

            // 属性验证9: 验证子分类名称在同一分类下唯一性
            for (const category of allUserCategories) {
              const subcategoryNames = category.subcategories.map(s => s.name);
              const uniqueSubNames = new Set(subcategoryNames);
              if (subcategoryNames.length !== uniqueSubNames.size) {
                throw new Error(`Subcategories should have unique names within category ${category.id}`);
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

  it('should maintain hierarchy consistency when creating categories with duplicate names', () => {
    fc.assert(
      fc.property(
        // 生成可能有重复名称的分类
        fc.record({
          userId: fc.uuid(),
          categories: fc.array(
            fc.oneof(
              fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
              fc.constantFrom('重复分类1', '重复分类2', '重复分类3') // 故意重复的名称
            ),
            { minLength: 2, maxLength: 5 }
          )
        }),
        (testData) => {
          const service = new MockCategoryService();
          const createdCategories: MockCategory[] = [];
          const failedCreations: string[] = [];

          try {
            // 尝试创建所有分类
            for (const categoryName of testData.categories) {
              try {
                const category = service.createCategory(testData.userId, categoryName);
                createdCategories.push(category);
              } catch (error) {
                // 记录失败的创建（应该是因为重复名称）
                if (error instanceof Error && error.message === '同名分类已存在') {
                  failedCreations.push(categoryName);
                } else {
                  throw error;
                }
              }
            }

            // 属性验证1: 所有成功创建的分类应该有唯一的名称
            const createdNames = createdCategories.map(cat => cat.name);
            const uniqueNames = new Set(createdNames);
            
            if (createdNames.length !== uniqueNames.size) {
              throw new Error('Created categories should have unique names');
            }

            // 属性验证2: 验证服务中的分类确实是唯一的
            const allCategories = service.getCategoriesByUser(testData.userId);
            const allNames = allCategories.map(cat => cat.name);
            const uniqueAllNames = new Set(allNames);

            if (allNames.length !== uniqueAllNames.size) {
              throw new Error('Service categories should have unique names');
            }

            // 属性验证3: 创建的分类数量应该等于唯一名称的数量
            const uniqueInputNames = new Set(testData.categories);
            if (createdCategories.length !== uniqueInputNames.size) {
              throw new Error(`Expected ${uniqueInputNames.size} unique categories, but created ${createdCategories.length}`);
            }

            // 属性验证4: 失败的创建应该都是重复名称
            const expectedFailures = testData.categories.length - uniqueInputNames.size;
            if (failedCreations.length !== expectedFailures) {
              throw new Error(`Expected ${expectedFailures} failed creations, but got ${failedCreations.length}`);
            }

            // 属性验证5: 所有创建的分类都应该属于正确的用户
            for (const category of createdCategories) {
              if (category.userId !== testData.userId) {
                throw new Error(`Category ${category.id} has wrong userId`);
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