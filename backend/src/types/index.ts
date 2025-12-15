export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Category {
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

export interface Subcategory {
  id: string;
  name: string;
  categoryId: string;
  order: number;
  bookmarks: Bookmark[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Bookmark {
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