import { SearchBar } from './SearchBar'
import { ThemeToggle } from './ThemeToggle'

interface HeaderProps {
  onMenuClick?: () => void
  sidebarOpen?: boolean
}

export function Header({ onMenuClick, sidebarOpen }: HeaderProps) {
  return (
    <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-3 sm:px-4 lg:px-6 py-4">
      <div className="flex items-center justify-between gap-4">
        {/* 移动端菜单按钮 */}
        <button
          onClick={onMenuClick}
          className="md:hidden p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          aria-label={sidebarOpen ? '关闭菜单' : '打开菜单'}
        >
          <svg 
            className={`w-5 h-5 text-gray-600 dark:text-gray-400 transition-transform duration-200 ${
              sidebarOpen ? 'rotate-90' : 'rotate-0'
            }`} 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            {sidebarOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>

        {/* 搜索栏 */}
        <div className="flex-1 max-w-lg">
          <SearchBar />
        </div>
        
        {/* 右侧工具栏 */}
        <div className="flex items-center space-x-2 sm:space-x-4">
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}