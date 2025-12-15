import { useState, useEffect, useCallback } from 'react'
import { useAppStore } from '../stores/appStore'
import { bookmarkService } from '../services/api'

export function SearchBar() {
  const { searchQuery, setSearchQuery, setFilteredBookmarks, isAuthenticated } = useAppStore()
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  // 防抖搜索函数
  const debouncedSearch = useCallback(
    debounce(async (query: string) => {
      if (!isAuthenticated) return

      if (!query.trim()) {
        setFilteredBookmarks([])
        setSearchError(null)
        return
      }

      setIsSearching(true)
      setSearchError(null)

      try {
        const response = await bookmarkService.searchBookmarks(query.trim())
        setFilteredBookmarks(response.bookmarks || [])
      } catch (err: any) {
        console.error('搜索失败:', err)
        setSearchError('搜索失败，请稍后重试')
        setFilteredBookmarks([])
      } finally {
        setIsSearching(false)
      }
    }, 300),
    [isAuthenticated, setFilteredBookmarks]
  )

  // 当搜索查询改变时执行搜索
  useEffect(() => {
    debouncedSearch(searchQuery)
  }, [searchQuery, debouncedSearch])

  // 处理搜索输入变化
  const handleSearchChange = (value: string) => {
    setSearchQuery(value)
  }

  // 清除搜索
  const clearSearch = () => {
    setSearchQuery('')
    setFilteredBookmarks([])
    setSearchError(null)
  }

  // 处理键盘事件
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      clearSearch()
    }
  }

  return (
    <div className="relative">
      {/* 搜索图标 */}
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        <svg
          className={`h-5 w-5 transition-colors ${
            isSearching ? 'text-primary-500' : 'text-gray-400'
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
      </div>

      {/* 搜索输入框 */}
      <input
        type="text"
        placeholder="搜索书签..."
        value={searchQuery}
        onChange={(e) => handleSearchChange(e.target.value)}
        onKeyDown={handleKeyDown}
        className={`input pl-10 pr-10 transition-colors ${
          searchError 
            ? 'border-red-300 focus:border-red-500 focus:ring-red-500' 
            : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
        }`}
      />

      {/* 加载指示器或清除按钮 */}
      <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
        {isSearching ? (
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-500"></div>
        ) : searchQuery ? (
          <button
            onClick={clearSearch}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            title="清除搜索"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        ) : null}
      </div>

      {/* 搜索错误提示 */}
      {searchError && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-2 z-10">
          <p className="text-xs text-red-700 dark:text-red-400">{searchError}</p>
        </div>
      )}
    </div>
  )
}

// 防抖函数
function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: number | null = null
  
  return (...args: Parameters<T>) => {
    if (timeout) {
      clearTimeout(timeout)
    }
    
    timeout = setTimeout(() => {
      func(...args)
    }, wait)
  }
}