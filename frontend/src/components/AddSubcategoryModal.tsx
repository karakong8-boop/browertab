import { useState, useEffect } from 'react'
import { useAppStore } from '../stores/appStore'
import { categoryService } from '../services/api'

interface AddSubcategoryModalProps {
  isOpen: boolean
  onClose: () => void
  categoryId: string
}

export function AddSubcategoryModal({ isOpen, onClose, categoryId }: AddSubcategoryModalProps) {
  const { loadCategories } = useAppStore()
  const [formData, setFormData] = useState({
    name: '',
    order: 0
  })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 重置表单
  const resetForm = () => {
    setFormData({
      name: '',
      order: 0
    })
    setError(null)
  }

  // 当模态框打开时重置表单
  useEffect(() => {
    if (isOpen) {
      resetForm()
    }
  }, [isOpen])

  // 处理表单提交
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // 验证必填字段
    if (!formData.name.trim()) {
      setError('请输入子分类名称')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      // 创建子分类
      await categoryService.createSubcategory(categoryId, {
        name: formData.name.trim(),
        order: formData.order
      })

      // 重新加载分类数据
      await loadCategories()
      
      // 关闭模态框
      onClose()
      resetForm()
      
      // 强制重新渲染当前分类
      const { currentCategory } = useAppStore.getState()
      if (currentCategory) {
        const updatedCategories = useAppStore.getState().categories
        const updatedCurrentCategory = updatedCategories.find(cat => cat.id === currentCategory.id)
        if (updatedCurrentCategory) {
          useAppStore.getState().setCurrentCategory(updatedCurrentCategory)
        }
      }
    } catch (err: any) {
      console.error('创建子分类失败:', err)
      setError(err.response?.data?.message || '创建子分类失败，请稍后重试')
    } finally {
      setIsLoading(false)
    }
  }

  // 如果模态框未打开，不渲染
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md mx-4">
        {/* 模态框头部 */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            添加子分类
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

          {/* 名称输入 */}
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              子分类名称 *
            </label>
            <input
              type="text"
              id="name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="输入子分类名称"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100"
              required
              autoFocus
            />
          </div>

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
              <span>{isLoading ? '创建中...' : '创建子分类'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}