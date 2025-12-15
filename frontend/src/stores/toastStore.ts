import { create } from 'zustand'

export interface Toast {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  title?: string
  message: string
  duration?: number // 毫秒，0表示不自动关闭
}

interface ToastState {
  toasts: Toast[]
  addToast: (toast: Omit<Toast, 'id'>) => void
  removeToast: (id: string) => void
  clearToasts: () => void
  // 便捷方法
  success: (message: string, title?: string, duration?: number) => void
  error: (message: string, title?: string, duration?: number) => void
  warning: (message: string, title?: string, duration?: number) => void
  info: (message: string, title?: string, duration?: number) => void
}

// 生成唯一ID
const generateId = () => Math.random().toString(36).substr(2, 9)

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],

  addToast: (toast) => {
    const newToast: Toast = {
      id: generateId(),
      duration: 5000, // 默认5秒
      ...toast,
    }
    
    set((state) => ({
      toasts: [...state.toasts, newToast]
    }))
  },

  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter(toast => toast.id !== id)
    }))
  },

  clearToasts: () => {
    set({ toasts: [] })
  },

  success: (message, title, duration = 4000) => {
    get().addToast({
      type: 'success',
      title,
      message,
      duration
    })
  },

  error: (message, title, duration = 6000) => {
    get().addToast({
      type: 'error',
      title,
      message,
      duration
    })
  },

  warning: (message, title, duration = 5000) => {
    get().addToast({
      type: 'warning',
      title,
      message,
      duration
    })
  },

  info: (message, title, duration = 4000) => {
    get().addToast({
      type: 'info',
      title,
      message,
      duration
    })
  },
}))