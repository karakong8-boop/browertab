import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Theme = 'light' | 'dark' | 'system'

interface ThemeState {
  theme: Theme
  actualTheme: 'light' | 'dark' // 实际应用的主题
  toggleTheme: () => void
  setTheme: (theme: Theme) => void
  initializeTheme: () => void
  applyTheme: (theme: 'light' | 'dark') => void
}

// 获取系统主题偏好
const getSystemTheme = (): 'light' | 'dark' => {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

// 应用主题到DOM
const applyThemeToDOM = (theme: 'light' | 'dark') => {
  const root = document.documentElement
  
  if (theme === 'dark') {
    root.classList.add('dark')
  } else {
    root.classList.remove('dark')
  }
  
  // 设置CSS变量用于主题切换动画
  root.style.setProperty('--theme-transition', 'all 0.3s ease-in-out')
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'system',
      actualTheme: getSystemTheme(),
      
      toggleTheme: () => {
        const currentTheme = get().theme
        let newTheme: Theme
        
        // 循环切换：system -> light -> dark -> system
        switch (currentTheme) {
          case 'system':
            newTheme = 'light'
            break
          case 'light':
            newTheme = 'dark'
            break
          case 'dark':
            newTheme = 'system'
            break
          default:
            newTheme = 'system'
        }
        
        const actualTheme = newTheme === 'system' ? getSystemTheme() : newTheme
        
        set({ theme: newTheme, actualTheme })
        applyThemeToDOM(actualTheme)
      },
      
      setTheme: (theme: Theme) => {
        const actualTheme = theme === 'system' ? getSystemTheme() : theme
        set({ theme, actualTheme })
        applyThemeToDOM(actualTheme)
      },
      
      applyTheme: (theme: 'light' | 'dark') => {
        set({ actualTheme: theme })
        applyThemeToDOM(theme)
      },
      
      initializeTheme: () => {
        const state = get()
        const actualTheme = state.theme === 'system' ? getSystemTheme() : state.theme
        
        set({ actualTheme })
        applyThemeToDOM(actualTheme)
        
        // 监听系统主题变化
        if (typeof window !== 'undefined') {
          const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
          
          const handleSystemThemeChange = (e: MediaQueryListEvent) => {
            const currentState = get()
            if (currentState.theme === 'system') {
              const newActualTheme = e.matches ? 'dark' : 'light'
              currentState.applyTheme(newActualTheme)
            }
          }
          
          mediaQuery.addEventListener('change', handleSystemThemeChange)
          
          // 清理函数
          return () => mediaQuery.removeEventListener('change', handleSystemThemeChange)
        }
      },
    }),
    {
      name: 'theme-storage',
      // 只持久化用户选择的主题，不持久化实际主题
      partialize: (state) => ({ theme: state.theme }),
    }
  )
)