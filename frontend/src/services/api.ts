import axios from 'axios'
import { useToastStore } from '../stores/toastStore'

// 创建axios实例
export const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// 错误消息映射
const getErrorMessage = (error: any): string => {
  if (error.response?.data?.error) {
    return error.response.data.error
  }
  
  if (error.response?.data?.message) {
    return error.response.data.message
  }
  
  switch (error.response?.status) {
    case 400:
      return '请求参数错误'
    case 401:
      return '未授权访问，请重新登录'
    case 403:
      return '没有权限执行此操作'
    case 404:
      return '请求的资源不存在'
    case 409:
      return '资源冲突，请检查数据'
    case 422:
      return '数据验证失败'
    case 429:
      return '请求过于频繁，请稍后重试'
    case 500:
      return '服务器内部错误'
    case 502:
      return '网关错误'
    case 503:
      return '服务暂时不可用'
    default:
      if (error.code === 'ECONNABORTED') {
        return '请求超时，请检查网络连接'
      }
      if (error.code === 'ERR_NETWORK') {
        return '网络连接失败，请检查网络设置'
      }
      return '网络错误，请稍后重试'
  }
}

// 请求拦截器 - 添加认证token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    const errorMessage = getErrorMessage(error)
    useToastStore.getState().error(errorMessage, '请求失败')
    return Promise.reject(error)
  }
)

// 响应拦截器 - 统一错误处理
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const errorMessage = getErrorMessage(error)
    
    // 401错误特殊处理 - 自动跳转登录
    if (error.response?.status === 401) {
      localStorage.removeItem('auth_token')
      useToastStore.getState().error('登录已过期，请重新登录', '认证失败')
      // 延迟跳转，让用户看到错误消息
      setTimeout(() => {
        window.location.href = '/login'
      }, 1500)
    } else {
      // 其他错误显示Toast通知
      useToastStore.getState().error(errorMessage, '操作失败')
    }
    
    return Promise.reject(error)
  }
)

// 成功操作的通知辅助函数
const showSuccessToast = (message: string, title?: string) => {
  useToastStore.getState().success(message, title)
}

// API服务函数
export const authService = {
  login: async (email: string, password: string) => {
    const response = await api.post('/auth/login', { email, password })
    if (response.data.token) {
      localStorage.setItem('auth_token', response.data.token)
      showSuccessToast('登录成功', '欢迎回来')
    }
    return response.data
  },
  
  register: async (email: string, password: string, name: string) => {
    const response = await api.post('/auth/register', { email, password, name })
    if (response.data.token) {
      localStorage.setItem('auth_token', response.data.token)
      showSuccessToast('注册成功', '欢迎加入')
    }
    return response.data
  },
  
  logout: async () => {
    try {
      await api.post('/auth/logout')
      showSuccessToast('已安全退出')
    } finally {
      localStorage.removeItem('auth_token')
    }
  },

  getCurrentUser: async () => {
    const response = await api.get('/auth/me')
    return response.data
  },
}

export const categoryService = {
  getCategories: async () => {
    const response = await api.get('/categories')
    return response.data
  },
  
  createCategory: async (category: any) => {
    const response = await api.post('/categories', category)
    showSuccessToast(`分类"${category.name}"创建成功`)
    return response.data
  },
  
  updateCategory: async (id: string, updates: any) => {
    const response = await api.put(`/categories/${id}`, updates)
    showSuccessToast(`分类"${updates.name}"更新成功`)
    return response.data
  },
  
  deleteCategory: async (id: string) => {
    await api.delete(`/categories/${id}`)
    showSuccessToast('分类删除成功')
  },

  createSubcategory: async (categoryId: string, subcategory: any) => {
    const response = await api.post(`/categories/${categoryId}/subcategories`, subcategory)
    showSuccessToast(`子分类"${subcategory.name}"创建成功`)
    return response.data
  },
}

export const bookmarkService = {
  getBookmarks: async () => {
    const response = await api.get('/bookmarks')
    return response.data
  },
  
  createBookmark: async (bookmark: any) => {
    const response = await api.post('/bookmarks', bookmark)
    showSuccessToast(`书签"${bookmark.title}"添加成功`)
    return response.data
  },
  
  updateBookmark: async (id: string, updates: any) => {
    const response = await api.put(`/bookmarks/${id}`, updates)
    showSuccessToast(`书签"${updates.title}"更新成功`)
    return response.data
  },

  updateBookmarkOrder: async (id: string, order: number) => {
    // 静默更新，不显示Toast通知
    const response = await api.put(`/bookmarks/${id}`, { order })
    return response.data
  },
  
  deleteBookmark: async (id: string) => {
    await api.delete(`/bookmarks/${id}`)
    showSuccessToast('书签删除成功')
  },
  
  searchBookmarks: async (query: string) => {
    const response = await api.get(`/bookmarks/search?q=${encodeURIComponent(query)}`)
    return response.data
  },
}

export const websiteInfoService = {
  getWebsiteInfo: async (url: string) => {
    const response = await api.post('/website-info', { url })
    return response.data
  },
}

export const tagService = {
  getTags: async () => {
    const response = await api.get('/tags')
    return response.data
  },
  
  createTag: async (tag: any) => {
    const response = await api.post('/tags', tag)
    showSuccessToast(`标签"${tag.name}"创建成功`)
    return response.data
  },
  
  updateTag: async (id: string, updates: any) => {
    const response = await api.put(`/tags/${id}`, updates)
    showSuccessToast(`标签"${updates.name}"更新成功`)
    return response.data
  },
  
  deleteTag: async (id: string) => {
    await api.delete(`/tags/${id}`)
    showSuccessToast('标签删除成功')
  },
}