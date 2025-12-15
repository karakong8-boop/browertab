import { useState } from 'react'
import { Bookmark } from '../stores/appStore'
import { HighlightText } from './HighlightText'
import { ContextMenu, ContextMenuItem } from './ContextMenu'

interface BookmarkCardProps {
  bookmark: Bookmark
  searchQuery?: string
  onEdit?: (bookmark: Bookmark) => void
  onDelete?: (bookmark: Bookmark) => void
}

export function BookmarkCard({ bookmark, searchQuery = '', onEdit, onDelete }: BookmarkCardProps) {
  const [imageError, setImageError] = useState(false)
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean
    position: { x: number; y: number }
  }>({
    isOpen: false,
    position: { x: 0, y: 0 }
  })

  // 处理书签点击 - 在新标签页中打开
  const handleBookmarkClick = () => {
    window.open(bookmark.url, '_blank', 'noopener,noreferrer')
  }

  // 处理右键菜单
  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    setContextMenu({
      isOpen: true,
      position: { x: e.clientX, y: e.clientY }
    })
  }

  // 关闭右键菜单
  const closeContextMenu = () => {
    setContextMenu(prev => ({ ...prev, isOpen: false }))
  }

  // 复制链接到剪贴板
  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(bookmark.url)
    } catch (err) {
      console.error('复制失败:', err)
    }
  }

  // 构建右键菜单项
  const contextMenuItems: ContextMenuItem[] = [
    {
      id: 'open',
      label: '打开链接',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
        </svg>
      ),
      onClick: () => window.open(bookmark.url, '_blank', 'noopener,noreferrer')
    },
    {
      id: 'copy',
      label: '复制链接',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      ),
      onClick: copyToClipboard
    },
    {
      id: 'separator1',
      label: '',
      separator: true,
      onClick: () => {}
    },
    {
      id: 'edit',
      label: '编辑书签',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      ),
      onClick: () => onEdit?.(bookmark),
      disabled: !onEdit
    },
    {
      id: 'delete',
      label: '删除书签',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      ),
      onClick: () => onDelete?.(bookmark),
      disabled: !onDelete,
      destructive: true
    }
  ]

  // 获取域名用于显示
  const getDomain = (url: string) => {
    try {
      const urlObj = new URL(url)
      return urlObj.hostname.replace('www.', '')
    } catch {
      return url
    }
  }



  return (
    <>
      <div
        className="card p-3 sm:p-4 hover:shadow-md transition-all duration-200 cursor-pointer group animate-fade-in h-40 flex flex-col relative"
        onClick={handleBookmarkClick}
        onContextMenu={handleContextMenu}
      >
        <div className="flex items-start space-x-3 h-full">
          {/* 拖拽指示器 */}
          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-50 transition-opacity duration-200">
            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
            </svg>
          </div>

          {/* 网站图标 */}
          <div className="flex-shrink-0">
            {bookmark.favicon && !imageError ? (
              <img
                src={bookmark.favicon}
                alt=""
                className="w-6 h-6 sm:w-8 sm:h-8 rounded"
                onError={() => setImageError(true)}
                loading="lazy"
              />
            ) : (
              <div className="w-6 h-6 sm:w-8 sm:h-8 bg-primary-100 dark:bg-primary-900 text-primary-600 dark:text-primary-400 rounded flex items-center justify-center text-xs sm:text-sm font-medium">
                {bookmark.title.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          {/* 书签内容 */}
          <div className="flex-1 min-w-0 flex flex-col h-full">
            <h3 className="text-sm sm:text-base font-medium text-gray-900 dark:text-gray-100 truncate group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
              <HighlightText text={bookmark.title} searchQuery={searchQuery} />
            </h3>
            
            {/* 描述区域 - 固定2行高度 */}
            <div className="flex-1 mt-1">
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed h-8 overflow-hidden">
                <HighlightText text={bookmark.description || '暂无描述'} searchQuery={searchQuery} />
              </p>
            </div>

            {/* 标签显示 */}
            {bookmark.tags && bookmark.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {bookmark.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag.id}
                    className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium text-white"
                    style={{ backgroundColor: tag.color }}
                  >
                    {tag.name}
                  </span>
                ))}
                {bookmark.tags.length > 3 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400">
                    +{bookmark.tags.length - 3}
                  </span>
                )}
              </div>
            )}
            
            {/* 底部区域 */}
            <div className="flex items-center justify-between mt-auto pt-2">
              <p className="text-xs text-gray-400 dark:text-gray-500 truncate flex-1 mr-2">
                {getDomain(bookmark.url)}
              </p>
              
              {/* 操作按钮 - 移动端始终显示，桌面端悬停显示 */}
              <div className="sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 flex space-x-1 flex-shrink-0">
                {onEdit && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onEdit(bookmark)
                    }}
                    className="p-1.5 sm:p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors rounded"
                    title="编辑书签"
                  >
                    <svg className="w-4 h-4 sm:w-3 sm:h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                )}
                
                {onDelete && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelete(bookmark)
                    }}
                    className="p-1.5 sm:p-1 text-gray-400 hover:text-red-500 transition-colors rounded"
                    title="删除书签"
                  >
                    <svg className="w-4 h-4 sm:w-3 sm:h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 右键上下文菜单 */}
      <ContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        items={contextMenuItems}
        onClose={closeContextMenu}
      />
    </>
  )
}