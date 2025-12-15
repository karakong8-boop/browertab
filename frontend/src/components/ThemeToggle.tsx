import { useState } from 'react'
import { useThemeStore } from '../stores/themeStore'

export function ThemeToggle() {
  const { theme, toggleTheme } = useThemeStore()
  const [isAnimating, setIsAnimating] = useState(false)

  // 处理主题切换动画
  const handleToggle = () => {
    setIsAnimating(true)
    toggleTheme()
    
    // 动画完成后重置状态
    setTimeout(() => {
      setIsAnimating(false)
    }, 300)
  }

  // 获取主题显示信息
  const getThemeInfo = () => {
    switch (theme) {
      case 'system':
        return {
          label: '跟随系统',
          nextLabel: '浅色模式',
          icon: 'system'
        }
      case 'light':
        return {
          label: '浅色模式',
          nextLabel: '深色模式',
          icon: 'light'
        }
      case 'dark':
        return {
          label: '深色模式',
          nextLabel: '跟随系统',
          icon: 'dark'
        }
      default:
        return {
          label: '跟随系统',
          nextLabel: '浅色模式',
          icon: 'system'
        }
    }
  }

  const themeInfo = getThemeInfo()

  return (
    <button
      onClick={handleToggle}
      className={`
        relative p-2 rounded-lg transition-all duration-300 ease-in-out
        hover:bg-gray-100 dark:hover:bg-gray-700 
        hover:scale-105 active:scale-95
        ${isAnimating ? 'animate-pulse' : ''}
      `}
      aria-label={`当前：${themeInfo.label}，点击切换到${themeInfo.nextLabel}`}
      title={`当前：${themeInfo.label}，点击切换到${themeInfo.nextLabel}`}
    >
      <div className="relative w-5 h-5">
        {/* 系统主题图标 */}
        <svg
          className={`
            absolute inset-0 w-5 h-5 text-gray-600 dark:text-gray-400 transition-all duration-300 ease-in-out
            ${theme === 'system' 
              ? 'opacity-100 rotate-0 scale-100' 
              : 'opacity-0 rotate-180 scale-75'
            }
          `}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
          />
        </svg>

        {/* 太阳图标 */}
        <svg
          className={`
            absolute inset-0 w-5 h-5 text-amber-500 transition-all duration-300 ease-in-out
            ${theme === 'light' 
              ? 'opacity-100 rotate-0 scale-100' 
              : 'opacity-0 rotate-180 scale-75'
            }
          `}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
          />
        </svg>

        {/* 月亮图标 */}
        <svg
          className={`
            absolute inset-0 w-5 h-5 text-blue-400 transition-all duration-300 ease-in-out
            ${theme === 'dark' 
              ? 'opacity-100 rotate-0 scale-100' 
              : 'opacity-0 rotate-180 scale-75'
            }
          `}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
          />
        </svg>
      </div>

      {/* 切换指示器 */}
      {isAnimating && (
        <div className="absolute inset-0 rounded-lg border-2 border-primary-400 animate-ping opacity-75"></div>
      )}

      {/* 系统主题指示器 */}
      {theme === 'system' && (
        <div className="absolute -bottom-1 -right-1 w-2 h-2 bg-primary-500 rounded-full border border-white dark:border-gray-800"></div>
      )}
    </button>
  )
}