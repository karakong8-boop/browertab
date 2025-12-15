import { useState } from 'react'
import { useAppStore, Bookmark } from '../stores/appStore'
import { bookmarkService } from '../services/api'

interface DeleteBookmarkModalProps {
  isOpen: boolean
  onClose: () => void
  bookmark: Bookmark | null
}

export function DeleteBookmarkModal({ isOpen, onClose, bookmark }: DeleteBookmarkModalProps) {
  const { loadBookmarks } = useAppStore()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 处理删除确认
  const handleDelete = async () => {
    if (!bookmark) return

    setIsLoading(true)
    setError(null)

    try {
      await bookmarkService.deleteBookmark(bookmark.id)

      // 重新加载书签数据
      await loadBookmarks()
      
      // 关闭模态框
      onClose()
    } catch (err: any) {
      console.error('删除书签失败:', err)
      setError(err.response?.data?.message || '删除书签失败，请稍后重试')
    } finally {
      setIsLoading(false)
    }
  }

  // 如果模态框未打开或没有书签数据，不渲染
  if (!isOpen || !bookmark) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md mx-4">
        {/* 模态框头部 */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            删除书签
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 模态框内容 */}
        <div className="p-6">
          {/* 错误提示 */}
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 mb-4">
              <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* 警告图标和消息 */}
          <div className="flex items-start space-x-4 mb-6">
            <div className="flex-shrink-0">
              <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <div className="flex-1">
              <h4 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
                确认删除书签
              </h4>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                您确定要删除以下书签吗？此操作无法撤销。
              </p>
              
              {/* 书签信息预览 */}
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 border">
                <div className="flex items-start space-x-3">
                  <div className="flex-shrink-0">
                    {bookmark.favicon ? (
                      <img
                        src={bookmark.favicon}
                        alt=""
                        className="w-6 h-6 rounded"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement
                          target.style.display = 'none'
                        }}
                      />
                    ) : (
                      <div className="w-6 h-6 bg-primary-100 dark:bg-primary-900 text-primary-600 dark:text-primary-400 rounded flex items-center justify-center text-xs font-medium">
                        {bookmark.title.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h5 className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                      {bookmark.title}
                    </h5>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {bookmark.url}
                    </p>
                    {bookmark.description && (
                      <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 line-clamp-2">
                        {bookmark.description}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 按钮组 */}
          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-50 rounded-lg transition-colors"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:bg-red-400 rounded-lg transition-colors flex items-center space-x-2"
            >
              {isLoading && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              )}
              <span>{isLoading ? '删除中...' : '确认删除'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}