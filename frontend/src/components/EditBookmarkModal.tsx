import { useState, useEffect } from 'react'
import { useAppStore, Bookmark } from '../stores/appStore'
import { bookmarkService, websiteInfoService } from '../services/api'
import { TagSelector } from './TagSelector'

interface EditBookmarkModalProps {
  isOpen: boolean
  onClose: () => void
  bookmark: Bookmark | null
}

export function EditBookmarkModal({ isOpen, onClose, bookmark }: EditBookmarkModalProps) {
  const { loadBookmarks } = useAppStore()
  const [formData, setFormData] = useState({
    title: '',
    url: '',
    description: '',
    favicon: '',
    order: 0
  })
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isFetchingInfo, setIsFetchingInfo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [urlError, setUrlError] = useState<string | null>(null)

  // 初始化表单数据
  useEffect(() => {
    if (isOpen && bookmark) {
      setFormData({
        title: bookmark.title || '',
        url: bookmark.url || '',
        description: bookmark.description || '',
        favicon: bookmark.favicon || '',
        order: bookmark.order || 0
      })
      setSelectedTagIds(bookmark.tags?.map(tag => tag.id) || [])
      setError(null)
      setUrlError(null)
    }
  }, [isOpen, bookmark])

  // 验证URL格式
  const isValidUrl = (url: string): boolean => {
    try {
      new URL(url)
      return true
    } catch {
      return false
    }
  }

  // 自动获取网站信息
  const fetchWebsiteInfo = async (url: string) => {
    if (!url.trim() || !isValidUrl(url)) {
      setUrlError('请输入有效的URL')
      return
    }

    setUrlError(null)
    setIsFetchingInfo(true)

    try {
      const response = await websiteInfoService.getWebsiteInfo(url)
      
      if (response.websiteInfo && response.websiteInfo.success) {
        const info = response.websiteInfo
        // 只在字段为空时自动填充
        setFormData(prev => ({
          ...prev,
          title: prev.title || info.title || '',
          description: prev.description || info.description || '',
          favicon: prev.favicon || info.favicon || ''
        }))
      }
    } catch (err) {
      console.error('获取网站信息失败:', err)
      // 不显示错误，因为这是可选功能
    } finally {
      setIsFetchingInfo(false)
    }
  }

  // 处理URL输入变化
  const handleUrlChange = (url: string) => {
    setFormData(prev => ({ ...prev, url }))
    
    // 清除之前的URL错误
    if (urlError) {
      setUrlError(null)
    }
  }

  // 处理URL失去焦点事件
  const handleUrlBlur = () => {
    if (formData.url.trim() && isValidUrl(formData.url) && formData.url !== bookmark?.url) {
      fetchWebsiteInfo(formData.url)
    }
  }

  // 处理表单提交
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!bookmark) return

    // 验证必填字段
    if (!formData.title.trim()) {
      setError('请输入书签标题')
      return
    }

    if (!formData.url.trim()) {
      setError('请输入书签URL')
      return
    }

    if (!isValidUrl(formData.url)) {
      setError('请输入有效的URL')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      await bookmarkService.updateBookmark(bookmark.id, {
        title: formData.title.trim(),
        url: formData.url.trim(),
        description: formData.description.trim() || undefined,
        favicon: formData.favicon.trim() || undefined,
        subcategoryId: bookmark.subcategoryId,
        order: formData.order,
        tagIds: selectedTagIds.length > 0 ? selectedTagIds : undefined
      })

      // 重新加载书签数据
      await loadBookmarks()
      
      // 关闭模态框
      onClose()
    } catch (err: any) {
      console.error('更新书签失败:', err)
      setError(err.response?.data?.message || '更新书签失败，请稍后重试')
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
            编辑书签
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
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* 错误提示 */}
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
              <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* URL输入 */}
          <div>
            <label htmlFor="edit-url" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              网址 *
            </label>
            <div className="relative">
              <input
                type="url"
                id="edit-url"
                value={formData.url}
                onChange={(e) => handleUrlChange(e.target.value)}
                onBlur={handleUrlBlur}
                placeholder="https://example.com"
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100 ${
                  urlError ? 'border-red-500' : 'border-gray-300'
                }`}
                required
              />
              {isFetchingInfo && (
                <div className="absolute right-3 top-2.5">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-500"></div>
                </div>
              )}
            </div>
            {urlError && (
              <p className="text-sm text-red-600 dark:text-red-400 mt-1">{urlError}</p>
            )}
          </div>

          {/* 标题输入 */}
          <div>
            <label htmlFor="edit-title" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              标题 *
            </label>
            <input
              type="text"
              id="edit-title"
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              placeholder="书签标题"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100"
              required
            />
          </div>

          {/* 描述输入 */}
          <div>
            <label htmlFor="edit-description" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              描述
            </label>
            <textarea
              id="edit-description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="书签描述（可选）"
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100"
            />
          </div>

          {/* 图标输入 */}
          <div>
            <label htmlFor="edit-favicon" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              图标URL
            </label>
            <input
              type="url"
              id="edit-favicon"
              value={formData.favicon}
              onChange={(e) => setFormData(prev => ({ ...prev, favicon: e.target.value }))}
              placeholder="https://example.com/favicon.ico（可选）"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100"
            />
          </div>

          {/* 标签选择 */}
          <TagSelector
            selectedTagIds={selectedTagIds}
            onTagsChange={setSelectedTagIds}
          />

          {/* 按钮组 */}
          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 disabled:bg-primary-400 rounded-lg transition-colors flex items-center space-x-2"
            >
              {isLoading && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              )}
              <span>{isLoading ? '保存中...' : '保存更改'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}