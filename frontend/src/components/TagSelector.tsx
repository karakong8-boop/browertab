import { useState, useEffect } from 'react'
import { useAppStore, Tag } from '../stores/appStore'
import { AddTagModal } from './AddTagModal'

interface TagSelectorProps {
  selectedTagIds: string[]
  onTagsChange: (tagIds: string[]) => void
  className?: string
}

export function TagSelector({ selectedTagIds, onTagsChange, className = '' }: TagSelectorProps) {
  const { tags, loadTags } = useAppStore()
  const [showAddTagModal, setShowAddTagModal] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // 加载标签数据
  useEffect(() => {
    loadTags()
  }, [loadTags])

  // 过滤标签
  const filteredTags = tags.filter(tag => 
    tag.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // 处理标签选择
  const handleTagToggle = (tagId: string) => {
    if (selectedTagIds.includes(tagId)) {
      // 取消选择
      onTagsChange(selectedTagIds.filter(id => id !== tagId))
    } else {
      // 添加选择
      onTagsChange([...selectedTagIds, tagId])
    }
  }

  // 获取选中的标签
  const selectedTags = tags.filter(tag => selectedTagIds.includes(tag.id))

  return (
    <div className={className}>
      {/* 已选择的标签 */}
      {selectedTags.length > 0 && (
        <div className="mb-3">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            已选择的标签
          </label>
          <div className="flex flex-wrap gap-2">
            {selectedTags.map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium text-white cursor-pointer hover:opacity-80 transition-opacity"
                style={{ backgroundColor: tag.color }}
                onClick={() => handleTagToggle(tag.id)}
              >
                {tag.name}
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 标签选择区域 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          选择标签
        </label>
        
        {/* 搜索框 */}
        <div className="relative mb-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索标签..."
            className="w-full px-3 py-2 pl-9 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100"
          />
          <svg className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        {/* 标签列表 */}
        <div className="max-h-40 overflow-y-auto border border-gray-200 dark:border-gray-600 rounded-lg">
          {filteredTags.length > 0 ? (
            <div className="p-2 space-y-1">
              {filteredTags.map((tag) => {
                const isSelected = selectedTagIds.includes(tag.id)
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => handleTagToggle(tag.id)}
                    className={`w-full flex items-center justify-between p-2 rounded-lg transition-colors ${
                      isSelected 
                        ? 'bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800' 
                        : 'hover:bg-gray-50 dark:hover:bg-gray-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: tag.color }}
                      />
                      <span className="text-sm text-gray-900 dark:text-gray-100">
                        {tag.name}
                      </span>
                      {tag.bookmarkCount !== undefined && (
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          ({tag.bookmarkCount})
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <svg className="w-4 h-4 text-primary-600 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="p-4 text-center text-gray-500 dark:text-gray-400">
              {searchQuery ? '未找到匹配的标签' : '暂无标签'}
            </div>
          )}
        </div>

        {/* 添加新标签按钮 */}
        <button
          type="button"
          onClick={() => setShowAddTagModal(true)}
          className="w-full mt-2 px-3 py-2 border-2 border-dashed border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-primary-400 hover:text-primary-600 dark:hover:border-primary-500 dark:hover:text-primary-400 rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          添加新标签
        </button>
      </div>

      {/* 添加标签模态框 */}
      <AddTagModal
        isOpen={showAddTagModal}
        onClose={() => setShowAddTagModal(false)}
      />
    </div>
  )
}