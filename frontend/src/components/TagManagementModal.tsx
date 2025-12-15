import { useState, useEffect } from 'react'
import { useAppStore, Tag } from '../stores/appStore'
import { tagService } from '../services/api'
import { AddTagModal } from './AddTagModal'

interface TagManagementModalProps {
  isOpen: boolean
  onClose: () => void
}

export function TagManagementModal({ isOpen, onClose }: TagManagementModalProps) {
  const { tags, loadTags } = useAppStore()
  const [showAddTagModal, setShowAddTagModal] = useState(false)
  const [editingTag, setEditingTag] = useState<Tag | null>(null)
  const [editFormData, setEditFormData] = useState({ name: '', color: '' })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 加载标签数据
  useEffect(() => {
    if (isOpen) {
      loadTags()
    }
  }, [isOpen, loadTags])

  // 开始编辑标签
  const startEditTag = (tag: Tag) => {
    setEditingTag(tag)
    setEditFormData({ name: tag.name, color: tag.color })
    setError(null)
  }

  // 取消编辑
  const cancelEdit = () => {
    setEditingTag(null)
    setEditFormData({ name: '', color: '' })
    setError(null)
  }

  // 保存编辑
  const saveEdit = async () => {
    if (!editingTag) return

    if (!editFormData.name.trim()) {
      setError('标签名称不能为空')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      await tagService.updateTag(editingTag.id, {
        name: editFormData.name.trim(),
        color: editFormData.color
      })
      await loadTags()
      cancelEdit()
    } catch (err: any) {
      console.error('更新标签失败:', err)
      setError(err.response?.data?.error || '更新标签失败')
    } finally {
      setIsLoading(false)
    }
  }

  // 删除标签
  const deleteTag = async (tag: Tag) => {
    if (!confirm(`确定要删除标签"${tag.name}"吗？这将从所有书签中移除此标签。`)) {
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      await tagService.deleteTag(tag.id)
      await loadTags()
    } catch (err: any) {
      console.error('删除标签失败:', err)
      setError(err.response?.data?.error || '删除标签失败')
    } finally {
      setIsLoading(false)
    }
  }

  // 如果模态框未打开，不渲染
  if (!isOpen) return null

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl mx-4 max-h-[80vh] flex flex-col">
          {/* 模态框头部 */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              标签管理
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
          <div className="flex-1 overflow-y-auto p-6">
            {/* 错误提示 */}
            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 mb-4">
                <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
              </div>
            )}

            {/* 添加标签按钮 */}
            <div className="mb-6">
              <button
                onClick={() => setShowAddTagModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                添加新标签
              </button>
            </div>

            {/* 标签列表 */}
            {tags.length > 0 ? (
              <div className="space-y-2">
                {tags.map((tag) => (
                  <div
                    key={tag.id}
                    className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-600 rounded-lg"
                  >
                    {editingTag?.id === tag.id ? (
                      // 编辑模式
                      <div className="flex-1 flex items-center gap-3">
                        <input
                          type="color"
                          value={editFormData.color}
                          onChange={(e) => setEditFormData(prev => ({ ...prev, color: e.target.value }))}
                          className="w-8 h-8 border border-gray-300 dark:border-gray-600 rounded cursor-pointer"
                        />
                        <input
                          type="text"
                          value={editFormData.name}
                          onChange={(e) => setEditFormData(prev => ({ ...prev, name: e.target.value }))}
                          className="flex-1 px-3 py-1 border border-gray-300 dark:border-gray-600 rounded focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-gray-100"
                          maxLength={50}
                        />
                        <div className="flex items-center gap-2">
                          <button
                            onClick={saveEdit}
                            disabled={isLoading}
                            className="px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700 disabled:bg-green-400 transition-colors"
                          >
                            保存
                          </button>
                          <button
                            onClick={cancelEdit}
                            className="px-3 py-1 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors"
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    ) : (
                      // 显示模式
                      <>
                        <div className="flex items-center gap-3">
                          <span
                            className="w-4 h-4 rounded-full"
                            style={{ backgroundColor: tag.color }}
                          />
                          <span className="font-medium text-gray-900 dark:text-gray-100">
                            {tag.name}
                          </span>
                          {tag.bookmarkCount !== undefined && (
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                              ({tag.bookmarkCount} 个书签)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => startEditTag(tag)}
                            className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                            title="编辑标签"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => deleteTag(tag)}
                            className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                            title="删除标签"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <div className="text-gray-500 dark:text-gray-400">
                  <svg className="w-12 h-12 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
                    暂无标签
                  </h3>
                  <p className="text-sm">
                    点击"添加新标签"创建您的第一个标签
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* 模态框底部 */}
          <div className="flex justify-end p-6 border-t border-gray-200 dark:border-gray-700">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors"
            >
              关闭
            </button>
          </div>
        </div>
      </div>

      {/* 添加标签模态框 */}
      <AddTagModal
        isOpen={showAddTagModal}
        onClose={() => setShowAddTagModal(false)}
      />
    </>
  )
}