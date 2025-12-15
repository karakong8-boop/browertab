# 设计文档

## 概述

网址分类收藏系统是一个现代化的单页面应用程序，采用响应式设计，为用户提供直观的书签管理体验。系统采用组件化架构，支持实时数据同步，并提供流畅的用户交互体验。

## 架构

### 整体架构
系统采用前后端分离的架构模式：

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   前端 (React)   │────│   API 服务层     │────│   数据存储层     │
│                 │    │                 │    │                 │
│ - 用户界面       │    │ - RESTful API   │    │ - 用户数据       │
│ - 状态管理       │    │ - 身份验证       │    │ - 分类数据       │
│ - 路由管理       │    │ - 数据验证       │    │ - 网站数据       │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### 技术栈
- **前端**: React 18 + TypeScript + Tailwind CSS
- **状态管理**: Zustand
- **HTTP客户端**: Axios
- **后端**: Node.js + Express + TypeScript
- **数据库**: PostgreSQL (推荐) 或 MySQL 8.0+
- **ORM**: Prisma
- **身份验证**: JWT

### 数据库选择说明

**PostgreSQL vs MySQL 对比:**

| 特性 | PostgreSQL | MySQL |
|------|------------|-------|
| UUID支持 | 原生UUID类型 | 需要CHAR(36)或BINARY(16) |
| JSON支持 | 原生JSON/JSONB类型 | JSON类型(5.7+) |
| 全文搜索 | 内置全文搜索 | 需要额外配置 |
| 事务支持 | 完整ACID支持 | InnoDB引擎支持ACID |
| 性能 | 复杂查询性能好 | 简单查询性能好 |
| 扩展性 | 垂直扩展优秀 | 水平扩展更容易 |

**推荐PostgreSQL的原因:**
1. 原生UUID支持，更适合分布式系统
2. 更好的JSON数据处理能力（未来可能存储书签元数据）
3. 内置全文搜索功能，便于实现书签搜索
4. 更严格的数据一致性保证

**如果选择MySQL，需要的调整:**
- UUID字段改为CHAR(36)类型
- 搜索功能可能需要额外的全文索引配置
- 某些高级查询可能需要重写

## 组件和接口

### 前端组件结构

```
App
├── Layout
│   ├── Sidebar
│   │   ├── UserProfile
│   │   ├── CategoryList
│   │   └── AddCategoryButton
│   ├── Header
│   │   ├── SearchBar
│   │   └── ThemeToggle
│   └── MainContent
│       ├── BookmarkGrid
│       │   ├── BookmarkCard
│       │   └── AddBookmarkCard
│       └── SubcategoryTabs
└── Modals
    ├── EditBookmarkModal
    ├── EditCategoryModal
    └── ConfirmDeleteModal
```

### 核心接口定义

```typescript
// 用户接口
interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  createdAt: Date;
  updatedAt: Date;
}

// 一级分类接口
interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  userId: string;
  order: number;
  subcategories: Subcategory[];
  createdAt: Date;
  updatedAt: Date;
}

// 二级分类接口
interface Subcategory {
  id: string;
  name: string;
  categoryId: string;
  order: number;
  bookmarks: Bookmark[];
  createdAt: Date;
  updatedAt: Date;
}

// 书签接口
interface Bookmark {
  id: string;
  title: string;
  url: string;
  description?: string;
  favicon?: string;
  subcategoryId: string;
  order: number;
  tags: Tag[];
  createdAt: Date;
  updatedAt: Date;
}

// 标签接口
interface Tag {
  id: string;
  name: string;
  color: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### API接口设计

```typescript
// 分类管理API
GET    /api/categories              // 获取用户所有分类
POST   /api/categories              // 创建新分类
PUT    /api/categories/:id          // 更新分类
DELETE /api/categories/:id          // 删除分类
POST   /api/categories/:id/subcategories  // 创建子分类

// 书签管理API
GET    /api/bookmarks               // 获取用户所有书签
POST   /api/bookmarks               // 创建新书签
PUT    /api/bookmarks/:id           // 更新书签
DELETE /api/bookmarks/:id           // 删除书签
GET    /api/bookmarks/search?q=keyword  // 搜索书签

// 标签管理API
GET    /api/tags                    // 获取用户所有标签
POST   /api/tags                    // 创建新标签
PUT    /api/tags/:id                // 更新标签
DELETE /api/tags/:id                // 删除标签

// 网站信息获取API
POST   /api/website-info            // 根据URL获取网站信息
```

## 数据模型

### 数据库表结构

**PostgreSQL版本:**
```sql
-- 用户表
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  avatar TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 分类表
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  icon VARCHAR(50) NOT NULL,
  color VARCHAR(20) NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 子分类表
CREATE TABLE subcategories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 书签表
CREATE TABLE bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  url TEXT NOT NULL,
  description TEXT,
  favicon TEXT,
  subcategory_id UUID REFERENCES subcategories(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 标签表
CREATE TABLE tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(50) NOT NULL,
  color VARCHAR(20) NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(name, user_id)
);

-- 书签标签关联表
CREATE TABLE bookmark_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bookmark_id UUID REFERENCES bookmarks(id) ON DELETE CASCADE,
  tag_id UUID REFERENCES tags(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(bookmark_id, tag_id)
);

-- 全文搜索索引
CREATE INDEX idx_bookmarks_search ON bookmarks 
USING gin(to_tsvector('english', title || ' ' || COALESCE(description, '')));
```

**MySQL版本 (如果选择MySQL):**
```sql
-- 用户表
CREATE TABLE users (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  avatar TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 分类表
CREATE TABLE categories (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(100) NOT NULL,
  icon VARCHAR(50) NOT NULL,
  color VARCHAR(20) NOT NULL,
  user_id CHAR(36),
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 子分类表
CREATE TABLE subcategories (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(100) NOT NULL,
  category_id CHAR(36),
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

-- 书签表
CREATE TABLE bookmarks (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  title VARCHAR(200) NOT NULL,
  url TEXT NOT NULL,
  description TEXT,
  favicon TEXT,
  subcategory_id CHAR(36),
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE CASCADE
);

-- 全文搜索索引
ALTER TABLE bookmarks ADD FULLTEXT(title, description);
```

### 状态管理结构

```typescript
interface AppState {
  // 用户状态
  user: User | null;
  isAuthenticated: boolean;
  
  // 数据状态
  categories: Category[];
  tags: Tag[];
  currentCategory: Category | null;
  currentSubcategory: Subcategory | null;
  searchQuery: string;
  filteredBookmarks: Bookmark[];
  
  // UI状态
  isLoading: boolean;
  theme: 'light' | 'dark';
  modals: {
    editBookmark: boolean;
    editCategory: boolean;
    confirmDelete: boolean;
  };
  
  // 操作方法
  actions: {
    // 分类操作
    loadCategories: () => Promise<void>;
    createCategory: (category: Omit<Category, 'id'>) => Promise<void>;
    updateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
    deleteCategory: (id: string) => Promise<void>;
    
    // 书签操作
    createBookmark: (bookmark: Omit<Bookmark, 'id'>) => Promise<void>;
    updateBookmark: (id: string, updates: Partial<Bookmark>) => Promise<void>;
    deleteBookmark: (id: string) => Promise<void>;
    
    // 标签操作
    loadTags: () => Promise<void>;
    createTag: (tag: Omit<Tag, 'id'>) => Promise<void>;
    updateTag: (id: string, updates: Partial<Tag>) => Promise<void>;
    deleteTag: (id: string) => Promise<void>;
    
    // 搜索操作
    setSearchQuery: (query: string) => void;
    searchBookmarks: (query: string) => Promise<void>;
    
    // UI操作
    setCurrentCategory: (category: Category) => void;
    setCurrentSubcategory: (subcategory: Subcategory) => void;
    toggleTheme: () => void;
    openModal: (modal: keyof AppState['modals']) => void;
    closeModal: (modal: keyof AppState['modals']) => void;
  };
}
```

## 正确性属性

*属性是应该在系统的所有有效执行中保持为真的特征或行为——本质上是关于系统应该做什么的正式声明。属性作为人类可读规范和机器可验证正确性保证之间的桥梁。*

**属性 1: 用户数据隔离**
*对于任何*用户，当访问系统时，只应显示属于该用户的分类和书签数据
**验证: 需求 1.1**

**属性 2: 分类层级管理**
*对于任何*分类操作（创建一级分类、创建二级分类），操作完成后分类应正确添加到指定层级，且层级关系应保持一致
**验证: 需求 1.2, 1.4**

**属性 3: 分类关联显示**
*对于任何*一级分类，当被选中时，应显示且仅显示属于该分类的所有二级分类
**验证: 需求 1.3**

**属性 4: 级联删除一致性**
*对于任何*分类，当被删除时，其所有子分类和包含的书签也应被删除，且不应在系统中留下孤立的数据
**验证: 需求 1.5**

**属性 5: 书签创建完整性**
*对于任何*有效的书签数据，创建操作应生成包含所有必需字段（标题、URL、描述、图标）的完整书签记录
**验证: 需求 2.1**

**属性 6: 网站信息获取**
*对于任何*有效的URL，系统应能够获取并返回相应的网站基本信息（标题、图标、描述）
**验证: 需求 2.3**

**属性 7: 书签更新一致性**
*对于任何*书签，编辑操作后，存储的数据应与用户输入的数据完全一致
**验证: 需求 2.4**

**属性 8: 书签删除完整性**
*对于任何*书签，删除操作后，该书签应从其所属分类中完全移除，且不应在任何查询中返回
**验证: 需求 2.5, 3.4**

**属性 9: 搜索过滤准确性**
*对于任何*搜索关键词和书签集合，搜索结果应包含且仅包含标题或描述中包含该关键词的书签
**验证: 需求 4.1, 4.2, 4.3**

**属性 10: 搜索状态一致性**
*对于任何*搜索状态，当搜索框为空时，应显示当前选中分类的所有书签；当有搜索词时，应显示过滤后的结果
**验证: 需求 4.4**

**属性 11: 数据持久化往返**
*对于任何*用户数据（分类、书签），保存后重新加载应返回完全相同的数据结构和内容
**验证: 需求 5.1, 5.2, 5.3**

## 错误处理

### 网络错误处理
- **连接超时**: 显示友好的错误消息，提供重试选项
- **服务器错误**: 区分不同类型的服务器错误，提供相应的用户指导
- **网络中断**: 实现离线模式，缓存用户操作，网络恢复后同步

### 数据验证错误
- **URL格式验证**: 检查URL格式有效性，提供格式提示
- **重复数据检查**: 防止在同一分类下添加重复的网站
- **必填字段验证**: 确保所有必需字段都已填写

### 用户操作错误
- **删除确认**: 所有删除操作都需要用户确认
- **批量操作限制**: 限制批量操作的数量，防止系统过载
- **权限验证**: 确保用户只能操作自己的数据

### 系统错误恢复
- **数据备份**: 定期自动备份用户数据
- **错误日志**: 记录详细的错误信息用于调试
- **优雅降级**: 在部分功能不可用时，确保核心功能仍可使用

## 测试策略

### 双重测试方法

系统将采用单元测试和基于属性的测试相结合的方法：

- **单元测试**验证特定示例、边缘情况和错误条件
- **基于属性的测试**验证应在所有输入中保持的通用属性
- 两种测试方法互补：单元测试捕获具体错误，属性测试验证一般正确性

### 单元测试要求

单元测试将覆盖：
- 特定的用户交互示例
- 组件之间的集成点
- 边缘情况和错误条件处理
- UI状态管理和模态框行为

### 基于属性的测试要求

- 使用 **fast-check** 作为JavaScript/TypeScript的属性测试库
- 每个属性测试配置为运行最少100次迭代
- 每个基于属性的测试必须使用以下格式标记：'**Feature: bookmark-manager, Property {number}: {property_text}**'
- 每个正确性属性必须由单个基于属性的测试实现
- 测试应生成智能的约束输入空间的生成器

### 测试覆盖范围

1. **数据模型测试**: 验证所有数据结构的完整性和一致性
2. **API端点测试**: 测试所有REST API的正确行为
3. **用户界面测试**: 验证组件渲染和用户交互
4. **集成测试**: 测试前后端数据流的完整性
5. **性能测试**: 验证关键操作的响应时间要求