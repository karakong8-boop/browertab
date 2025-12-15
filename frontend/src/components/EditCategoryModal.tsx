import { useState, useEffect } from 'react'
import { useAppStore } from '../stores/appStore'
import { categoryService } from '../services/api'

interface EditCategoryModalProps {
  isOpen: boolean
  onClose: () => void
  category: any | null
}

export function EditCategoryModal({ isOpen, onClose, category }: EditCategoryModalProps) {
  const { categories, setCategories } = useAppStore()
  const [formData, setFormData] = useState({
    name: '',
    icon: '📁',
    color: '#3b82f6'
  })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  // 预定义的图标选项
  const iconOptions = [
    '📁', '🛠️', '🎨', '📚', '💼', '🏠', '🎮', '🎵', 
    '📱', '💻', '🌐', '📊', '🔧', '🎯', '💡', '🚀'
  ]

  // 预定义的颜色选项
  const colorOptions = [
    '#3b82f6', // blue
    '#10b981', // emerald
    '#f59e0b', // amber
    '#ef4444', // red
    '#8b5cf6', // violet
    '#06b6d4', // cyan
    '#84cc16', // lime
    '#f97316', // orange
    '#ec4899', // pink
    '#6b7280'  // gray
  ]

  // 当分类数据变化时更新表单
  useEffect(() => {
    if (category) {
      setFormData({
        name: category.name || '',
        icon: category.icon || '📁',
        color: category.color || '#3b82f6'
      })
      setError('')
    }
  }, [category])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!category) return
    
    setIsLoading(true)
    setError('')

    try {
      // 验证表单
      if (!formData.name.trim()) {
        setError('分类名称不能为空')
        return
      }

      // 检查名称是否重复（排除当前分类）
      if (categories.some(cat => cat.id !== category.id && cat.name.toLowerCase() === formData.name.toLowerCase())) {
        setError('分类名称已存在')
        return
      }

      // 更新分类
      const response = await categoryService.updateCategory(category.id, {
        name: formData.name.trim(),
        icon: formData.icon,
        color: formData.color
      })

      // 更新分类列表
      const updatedCategories = categories.map(cat => 
        cat.id === category.id ? response.category : cat
      )
      setCategories(updatedCategories)

      onClose()
    } catch (err: any) {
      setError(err.response?.data?.error || '更新分类失败')
    } finally {
      setIsLoading(false)
    }
  }

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    setError('') // 清除错误信息
  }

  if (!isOpen || !category) return null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* 背景遮罩 */}
      <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        <div 
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          onClick={onClose}
        />

        {/* 模态框内容 */}
        <div className="inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
          <form onSubmit={handleSubmit}>
            <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
              <div className="sm:flex sm:items-start">
                <div className="w-full">
                  <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-gray-100 mb-4">
                    编辑分类
                  </h3>

                  {error && (
                    <div className="mb-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-3 py-2 rounded text-sm">
                      {error}
                    </div>
                  )}

                  {/* 分类名称 */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      分类名称
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => handleChange('name', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      placeholder="请输入分类名称"
                      maxLength={50}
                      required
                    />
                  </div>

                  {/* 图标选择 */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      选择图标
                    </label>
                    <div className="grid grid-cols-8 gap-2">
                      {iconOptions.map((icon) => (
                        <button
                          key={icon}
                          type="button"
                          onClick={() => handleChange('icon', icon)}
                          className={`p-2 text-xl rounded-md border-2 transition-colors ${
                            formData.icon === icon
                              ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                              : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                          }`}
                        >
                          {icon}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 颜色选择 */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      选择颜色
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {colorOptions.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => handleChange('color', color)}
                          className={`w-8 h-8 rounded-full border-2 transition-transform ${
                            formData.color === color
                              ? 'border-gray-400 dark:border-gray-300 scale-110'
                              : 'border-gray-200 dark:border-gray-600 hover:scale-105'
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* 预览 */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      预览
                    </label>
                    <div 
                      className="flex items-center space-x-3 p-3 rounded-lg border-l-4 transition-colors"
                      style={{ 
                        backgroundColor: formData.color + '20', // 20% opacity
                        borderLeftColor: formData.color 
                      }}
                    >
                      <span className="text-xl">{formData.icon}</span>
                      <span 
                        className="text-sm font-medium"
                        style={{ color: formData.color }}
                      >
                        {formData.name || '分类名称'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 按钮区域 */}
            <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
              <button
                type="submit"
                disabled={isLoading || !formData.name.trim()}
                className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-primary-600 text-base font-medium text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <div className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    更新中...
                  </div>
                ) : (
                  '保存更改'
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                取消
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}