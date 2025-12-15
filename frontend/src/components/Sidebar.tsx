import { useState } from 'react'
import { UserProfile } from './UserProfile'
import { CategoryList } from './CategoryList'
import { AddCategoryButton } from './AddCategoryButton'
import { TagManagementModal } from './TagManagementModal'

interface SidebarProps {
  onClose?: () => void
}

export function Sidebar({ onClose }: SidebarProps) {
  const [showTagManagement, setShowTagManagement] = useState(false)

  return (
    <div className="w-full h-full bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col">
      {/* 移动端关闭按钮 */}
      <div className="md:hidden flex justify-end p-4 border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={onClose}
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          aria-label="关闭侧边栏"
        >
          <svg className="w-5 h-5 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* 用户资料区域 */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <UserProfile />
      </div>
      
      {/* 分类区域 */}
      <div className="flex-1 overflow-auto">
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              分类
            </h2>
            <AddCategoryButton />
          </div>
          <CategoryList />
        </div>
      </div>

      {/* 标签管理区域 */}
      <div className="border-t border-gray-200 dark:border-gray-700 p-4">
        <button
          onClick={() => setShowTagManagement(true)}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-primary-400 hover:text-primary-600 dark:hover:border-primary-500 dark:hover:text-primary-400 rounded-lg transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
          </svg>
          <span className="font-medium">标签管理</span>
        </button>
      </div>

      {/* 标签管理模态框 */}
      <TagManagementModal
        isOpen={showTagManagement}
        onClose={() => setShowTagManagement(false)}
      />
    </div>
  )
}