import { describe, it } from 'vitest';
import * as fc from 'fast-check';

/**
 * **Feature: bookmark-manager, Property 3: 分类关联显示**
 * **Validates: Requirement 1.3**
 * 
 * Property: For any primary category, when selected, it should display all and only 
 * the subcategories that belong to that category
 */

// 模拟分类关联显示的数据结构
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

// 模拟分类显示服务
class MockCategoryDisplayService {
  private categories: MockCategory[] = [];
  private subcategories: MockSubcategory[] = [];

  addCategory(userId: string, name: string): MockCategory {
    const category: MockCategory = {
      id: `cat-${Date.now()}-${Math.random()}`,
      name,
      userId,
      subcategories: []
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
    category.subcategories.push(subcategory);
    return subcategory;
  }

  // 模拟选择分类时的显示逻辑
  selectCategory(categoryId: string): MockSubcategory[] {
    const category = this.categories.find(c => c.id === categoryId);
    if (!category) {
      return [];
    }
    
    // 返回属于该分类的所有子分类
    return this.subcategories.filter(s => s.categoryId === categoryId);
  }

  getAllCategories(): MockCategory[] {
    return this.categories;
  }

  getAllSubcategories(): MockSubcategory[] {
    return this.subcategories;
  }

  clear() {
    this.categories = [];
    this.subcategories = [];
  }
}

describe('Category Association Display Property Tests', () => {

  it('should display correct subcategories when selecting a category', () => {
    fc.assert(
      fc.property(
        // 生成测试数据：多个分类和它们的子分类
        fc.record({
          userId: fc.uuid(),
          categories: fc.array(
            fc.record({
              name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
              subcategories: fc.array(
                fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
                { minLength: 0, maxLength: 5 }
              )
            }),
            { minLength: 1, maxLength: 5 }
          )
        }),
        (testData) => {
          const service = new MockCategoryDisplayService();
          const createdCategories: MockCategory[] = [];

          try {
            // 创建分类和子分类
            for (const categoryData of testData.categories) {
              const category = service.addCategory(testData.userId, categoryData.name);
              createdCategories.push(category);

              // 为每个分类添加子分类
              for (const subcategoryName of categoryData.subcategories) {
                service.addSubcategory(category.id, subcategoryName);
              }
            }

            // 测试每个分类的关联显示
            for (let i = 0; i < createdCategories.length; i++) {
              const category = createdCategories[i];
              const expectedSubcategories = testData.categories[i].subcategories;

              // 选择分类并获取显示的子分类
              const displayedSubcategories = service.selectCategory(category.id);

              // 属性验证1: 显示的子分类数量应该等于预期数量
              if (displayedSubcategories.length !== expectedSubcategories.length) {
                throw new Error(
                  `Category ${category.name} should display ${expectedSubcategories.length} subcategories, ` +
                  `but displayed ${displayedSubcategories.length}`
                );
              }

              // 属性验证2: 所有显示的子分类都应该属于当前选中的分类
              for (const subcategory of displayedSubcategories) {
                if (subcategory.categoryId !== category.id) {
                  throw new Error(
                    `Subcategory ${subcategory.name} belongs to category ${subcategory.categoryId}, ` +
                    `but should belong to ${category.id}`
                  );
                }
              }

              // 属性验证3: 显示的子分类名称应该与预期的名称匹配
              const displayedNames = displayedSubcategories.map(s => s.name).sort();
              const expectedNames = expectedSubcategories.slice().sort();
              
              if (JSON.stringify(displayedNames) !== JSON.stringify(expectedNames)) {
                throw new Error(
                  `Category ${category.name} displayed subcategories [${displayedNames.join(', ')}], ` +
                  `but expected [${expectedNames.join(', ')}]`
                );
              }

              // 属性验证4: 不应该显示属于其他分类的子分类
              const allOtherSubcategories = service.getAllSubcategories()
                .filter(s => s.categoryId !== category.id);
              
              for (const otherSubcategory of allOtherSubcategories) {
                const foundInDisplayed = displayedSubcategories.find(s => s.id === otherSubcategory.id);
                if (foundInDisplayed) {
                  throw new Error(
                    `Category ${category.name} should not display subcategory ${otherSubcategory.name} ` +
                    `which belongs to category ${otherSubcategory.categoryId}`
                  );
                }
              }
            }

            // 属性验证5: 测试选择不存在的分类
            const nonExistentCategoryId = 'non-existent-category-id';
            const emptyResult = service.selectCategory(nonExistentCategoryId);
            if (emptyResult.length !== 0) {
              throw new Error(
                `Selecting non-existent category should return empty array, ` +
                `but returned ${emptyResult.length} items`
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

  it('should maintain association consistency across multiple category selections', () => {
    fc.assert(
      fc.property(
        // 生成多个分类和选择序列
        fc.record({
          userId: fc.uuid(),
          categories: fc.array(
            fc.record({
              name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
              subcategories: fc.array(
                fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
                { minLength: 0, maxLength: 3 }
              )
            }),
            { minLength: 2, maxLength: 4 }
          ),
          selectionSequence: fc.array(
            fc.integer({ min: 0, max: 10 }), // 分类索引序列
            { minLength: 1, maxLength: 10 }
          )
        }),
        (testData) => {
          const service = new MockCategoryDisplayService();
          const createdCategories: MockCategory[] = [];

          try {
            // 创建分类和子分类
            for (const categoryData of testData.categories) {
              const category = service.addCategory(testData.userId, categoryData.name);
              createdCategories.push(category);

              for (const subcategoryName of categoryData.subcategories) {
                service.addSubcategory(category.id, subcategoryName);
              }
            }

            // 执行选择序列
            for (const selectionIndex of testData.selectionSequence) {
              if (createdCategories.length === 0) continue;
              
              const categoryIndex = selectionIndex % createdCategories.length;
              const selectedCategory = createdCategories[categoryIndex];
              const expectedSubcategories = testData.categories[categoryIndex].subcategories;

              // 选择分类
              const displayedSubcategories = service.selectCategory(selectedCategory.id);

              // 属性验证1: 每次选择都应该返回一致的结果
              if (displayedSubcategories.length !== expectedSubcategories.length) {
                throw new Error(
                  `Inconsistent result for category ${selectedCategory.name}: ` +
                  `expected ${expectedSubcategories.length} subcategories, got ${displayedSubcategories.length}`
                );
              }

              // 属性验证2: 验证关联的完整性
              for (const subcategory of displayedSubcategories) {
                if (subcategory.categoryId !== selectedCategory.id) {
                  throw new Error(
                    `Association broken: subcategory ${subcategory.name} ` +
                    `should belong to ${selectedCategory.id}, but belongs to ${subcategory.categoryId}`
                  );
                }
              }

              // 属性验证3: 验证显示的子分类确实存在于服务中
              for (const subcategory of displayedSubcategories) {
                const foundInService = service.getAllSubcategories()
                  .find(s => s.id === subcategory.id);
                if (!foundInService) {
                  throw new Error(`Displayed subcategory ${subcategory.id} not found in service`);
                }
              }

              // 属性验证4: 验证没有遗漏应该显示的子分类
              const allSubcategoriesForCategory = service.getAllSubcategories()
                .filter(s => s.categoryId === selectedCategory.id);
              
              if (displayedSubcategories.length !== allSubcategoriesForCategory.length) {
                throw new Error(
                  `Missing subcategories for category ${selectedCategory.name}: ` +
                  `service has ${allSubcategoriesForCategory.length}, displayed ${displayedSubcategories.length}`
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

  it('should handle empty categories correctly', () => {
    fc.assert(
      fc.property(
        // 生成包含空分类的测试数据
        fc.record({
          userId: fc.uuid(),
          categories: fc.array(
            fc.record({
              name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
              hasSubcategories: fc.boolean()
            }),
            { minLength: 1, maxLength: 5 }
          )
        }),
        (testData) => {
          const service = new MockCategoryDisplayService();
          const createdCategories: MockCategory[] = [];

          try {
            // 创建分类，有些有子分类，有些没有
            for (const categoryData of testData.categories) {
              const category = service.addCategory(testData.userId, categoryData.name);
              createdCategories.push(category);

              if (categoryData.hasSubcategories) {
                // 添加一个子分类
                service.addSubcategory(category.id, `${categoryData.name}-子分类`);
              }
            }

            // 测试每个分类的显示
            for (let i = 0; i < createdCategories.length; i++) {
              const category = createdCategories[i];
              const shouldHaveSubcategories = testData.categories[i].hasSubcategories;

              const displayedSubcategories = service.selectCategory(category.id);

              // 属性验证1: 空分类应该显示空列表
              if (!shouldHaveSubcategories) {
                if (displayedSubcategories.length !== 0) {
                  throw new Error(
                    `Empty category ${category.name} should display no subcategories, ` +
                    `but displayed ${displayedSubcategories.length}`
                  );
                }
              } else {
                // 属性验证2: 有子分类的分类应该显示正确数量
                if (displayedSubcategories.length !== 1) {
                  throw new Error(
                    `Category ${category.name} should display 1 subcategory, ` +
                    `but displayed ${displayedSubcategories.length}`
                  );
                }

                // 属性验证3: 显示的子分类应该属于正确的分类
                const subcategory = displayedSubcategories[0];
                if (subcategory.categoryId !== category.id) {
                  throw new Error(
                    `Subcategory ${subcategory.name} should belong to ${category.id}, ` +
                    `but belongs to ${subcategory.categoryId}`
                  );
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