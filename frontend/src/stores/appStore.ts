import { create } from 'zustand'

// Types
interface User {
  id: string
  email: string
  name: string
  avatar?: string
}

interface Tag {
  id: string
  name: string
  color: string
  userId: string
  createdAt: string
  updatedAt: string
  bookmarkCount?: number
}

interface Category {
  id: string
  name: string
  icon: string
  color: string
  userId: string
  order: number
  subcategories: Subcategory[]
}

interface Subcategory {
  id: string
  name: string
  categoryId: string
  order: number
  bookmarks: Bookmark[]
}

interface Bookmark {
  id: string
  title: string
  url: string
  description?: string
  favicon?: string
  subcategoryId: string
  order: number
  tags?: Tag[]
}

interface AppState {
  // User state
  user: User | null
  isAuthenticated: boolean
  
  // Data state
  categories: Category[]
  bookmarks: Bookmark[]
  tags: Tag[]
  currentCategory: Category | null
  currentSubcategory: Subcategory | null
  searchQuery: string
  filteredBookmarks: Bookmark[]
  
  // UI state
  isLoading: boolean
  modals: {
    editBookmark: boolean
    editCategory: boolean
    confirmDelete: boolean
  }
  
  // Actions
  setUser: (user: User | null) => void
  initializeAuth: () => Promise<void>
  setCategories: (categories: Category[]) => void
  setBookmarks: (bookmarks: Bookmark[]) => void
  setTags: (tags: Tag[]) => void
  loadCategories: () => Promise<void>
  loadBookmarks: () => Promise<void>
  loadTags: () => Promise<void>
  setCurrentCategory: (category: Category | null) => void
  setCurrentSubcategory: (subcategory: Subcategory | null) => void
  setSearchQuery: (query: string) => void
  setFilteredBookmarks: (bookmarks: Bookmark[]) => void
  setIsLoading: (loading: boolean) => void
  openModal: (modal: keyof AppState['modals']) => void
  closeModal: (modal: keyof AppState['modals']) => void
  closeAllModals: () => void
}

export const useAppStore = create<AppState>((set) => ({
  // Initial state
  user: null,
  isAuthenticated: false,
  categories: [],
  bookmarks: [],
  tags: [],
  currentCategory: null,
  currentSubcategory: null,
  searchQuery: '',
  filteredBookmarks: [],
  isLoading: false,
  modals: {
    editBookmark: false,
    editCategory: false,
    confirmDelete: false,
  },
  
  // Actions
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  
  initializeAuth: async () => {
    const token = localStorage.getItem('auth_token')
    if (!token) return
    
    try {
      const { authService } = await import('../services/api')
      const data = await authService.getCurrentUser()
      set({ user: data.user, isAuthenticated: true })
    } catch (error) {
      console.error('初始化认证失败:', error)
      localStorage.removeItem('auth_token')
      set({ user: null, isAuthenticated: false })
    }
  },
  
  setCategories: (categories) => set({ categories }),
  
  setBookmarks: (bookmarks) => set({ bookmarks }),
  
  setTags: (tags) => set({ tags }),
  
  loadCategories: async () => {
    try {
      set({ isLoading: true })
      const { categoryService } = await import('../services/api')
      const response = await categoryService.getCategories()
      set({ categories: response.categories })
    } catch (error) {
      console.error('加载分类失败:', error)
    } finally {
      set({ isLoading: false })
    }
  },
  
  loadBookmarks: async () => {
    try {
      set({ isLoading: true })
      const { bookmarkService } = await import('../services/api')
      const response = await bookmarkService.getBookmarks()
      set({ bookmarks: response.bookmarks })
    } catch (error) {
      console.error('加载书签失败:', error)
    } finally {
      set({ isLoading: false })
    }
  },
  
  loadTags: async () => {
    try {
      const { tagService } = await import('../services/api')
      const response = await tagService.getTags()
      set({ tags: response.tags })
    } catch (error) {
      console.error('加载标签失败:', error)
    }
  },
  
  setCurrentCategory: (category) => set({ 
    currentCategory: category,
    currentSubcategory: null // Reset subcategory when changing category
  }),
  
  setCurrentSubcategory: (subcategory) => set({ currentSubcategory: subcategory }),
  
  setSearchQuery: (query) => set({ searchQuery: query }),
  
  setFilteredBookmarks: (bookmarks) => set({ filteredBookmarks: bookmarks }),
  
  setIsLoading: (loading) => set({ isLoading: loading }),
  
  openModal: (modal) => set((state) => ({
    modals: { ...state.modals, [modal]: true }
  })),
  
  closeModal: (modal) => set((state) => ({
    modals: { ...state.modals, [modal]: false }
  })),
  
  closeAllModals: () => set({
    modals: {
      editBookmark: false,
      editCategory: false,
      confirmDelete: false,
    }
  }),
}))

// Export types for use in other files
export type { User, Category, Subcategory, Bookmark, Tag }