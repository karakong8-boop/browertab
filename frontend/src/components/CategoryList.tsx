import { useEffect, useState } from 'react'
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd'
import { useAppStore } from '../stores/appStore'
import { categoryService } from '../services/api'
import { EditCategoryModal } from './EditCategoryModal'
import { DeleteCategoryModal } from './DeleteCategoryModal'
import { ContextMenu, ContextMenuItem } from './ContextMenu'

// 导出分类拖拽处理函数
export const handleCategoryDragEnd = async (result: DropResult, categories: any[], setCategories: any, setError: any) => {
  const { destination, source } = result

  // 如果没有目标位置，或者位置没有改变，则不做任何操作
  if (!destination || 
      (destination.droppableId === source.droppableId && 
       destination.index === source.index)) {
    return
  }

  // 只处理分类拖拽
  if (source.droppableId !== 'categories' || destination.droppableId !== 'categories') {
    return
  }

  try {
    // 创建新的分类数组
    const sortedCategories = [...categories].sort((a, b) => a.order - b.order)
    const newCategories = Array.from(sortedCategories)
    const [reorderedItem] = newCategories.splice(source.index, 1)
    newCategories.splice(destination.index, 0, reorderedItem)

    // 更新本地状态（乐观更新）
    const updatedCategories = newCategories.map((category, index) => ({
      ...category,
      order: index
    }))

    // 临时更新本地状态
    setCategories(updatedCategories)

    // 批量更新分类顺序
    const { categoryService } = await import('../services/api')
    const updatePromises = updatedCategories.map((category) => 
      categoryService.updateCategory(category.id, {
        ...category,
        order: category.order
      })
    )

    await Promise.all(updatePromises)
    
    // 重新加载分类以确保数据一致性
    const response = await categoryService.getCategories()
    setCategories(response.categories || [])
  } catch (error) {
    console.error('更新分类顺序失败:', error)
    setError('更新分类顺序失败，请稍后重试')
    // 重新加载分类以恢复正确状态
    try {
      const { categoryService } = await import('../services/api')
      const response = await categoryService.getCategories()
      setCategories(response.categories || [])
    } catch (reloadError) {
      console.error('重新加载分类失败:', reloadError)
    }
  }
}

export function CategoryList() {
  const { 
    categories, 
    currentCategory, 
    setCategories, 
    setCurrentCategory,
    setCurrentSubcategory,
    isLoading,
    setIsLoading 
  } = useAppStore()
  
  const [error, setError] = useState<string | null>(null)
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean
    position: { x: number; y: number }
    category: any
  }>({
    isOpen: false,
    position: { x: 0, y: 0 },
    category: null
  })
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<any | null>(null)

  // 加载分类数据
  useEffect(() => {
    const loadCategories = async () => {
      try {
        setIsLoading(true)
        setError(null)
        const response = await categoryService.getCategories()
        setCategories(response.categories || [])
      } catch (err: any) {
        console.error('加载分类失败:', err)
        setError(err.response?.data?.error || '加载分类失败')
      } finally {
        setIsLoading(false)
      }
    }

    loadCategories()
  }, [setCategories, setIsLoading])

  const handleCategoryClick = (category: any) => {
    setCurrentCategory(category)
    // 重置子分类选择
    setCurrentSubcategory(null)
  }

  const handleContextMenu = (e: React.MouseEvent, category: any) => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({
      isOpen: true,
      position: { x: e.clientX, y: e.clientY },
      category
    })
  }

  const closeContextMenu = () => {
    setContextMenu(prev => ({ ...prev, isOpen: false }))
  }

  const handleEditCategory = (category: any) => {
    setSelectedCategory(category)
    setEditModalOpen(true)
  }

  const handleDeleteCategory = (category: any) => {
    setSelectedCategory(category)
    setDeleteModalOpen(true)
  }



  // 构建分类右键菜单项
  const getCategoryContextMenuItems = (category: any): ContextMenuItem[] => [
    {
      id: 'edit',
      label: '编辑分类',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      ),
      onClick: () => handleEditCategory(category)
    },
    {
      id: 'separator1',
      label: '',
      separator: true,
      onClick: () => {}
    },
    {
      id: 'delete',
      label: '删除分类',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      ),
      onClick: () => handleDeleteCategory(category),
      destructive: true
    }
  ]



  if (isLoading) {
    return (
      <div className="space-y-2">
        {/* 加载骨架屏 */}
        {[1, 2, 3].map((i) => (
          <div key={i} className="animate-pulse">
            <div className="flex items-center space-x-3 p-3">
              <div className="w-6 h-6 bg-gray-300 dark:bg-gray-600 rounded"></div>
              <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-20"></div>
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 text-center">
        <div className="text-red-500 dark:text-red-400 text-sm mb-2">
          {error}
        </div>
        <button
          onClick={() => window.location.reload()}
          className="text-xs text-primary-600 dark:text-primary-400 hover:underline"
        >
          重试
        </button>
      </div>
    )
  }

  if (categories.length === 0) {
    return (
      <div className="p-4 text-center text-gray-500 dark:text-gray-400 text-sm">
        <div className="mb-2">暂无分类</div>
        <div className="text-xs">点击下方按钮创建第一个分类</div>
      </div>
    )
  }

  // 按order排序分类
  const sortedCategories = [...categories].sort((a, b) => a.order - b.order)

  return (
    <>
      <Droppable droppableId="categories">
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`space-y-1 ${snapshot.isDraggingOver ? 'bg-gray-50 dark:bg-gray-800/50 rounded-lg p-2' : ''}`}
          >
            {sortedCategories.map((category, index) => (
              <Draggable key={category.id} draggableId={`category-${category.id}`} index={index}>
                {(provided, snapshot) => (
                  <button
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    {...provided.dragHandleProps}
                    onClick={() => handleCategoryClick(category)}
                    onContextMenu={(e) => handleContextMenu(e, category)}
                    className={`w-full flex items-center space-x-3 p-3 rounded-lg transition-all duration-200 text-left ${
                      snapshot.isDragging 
                        ? 'shadow-lg scale-105 rotate-1 z-50' 
                        : ''
                    } ${
                      currentCategory?.id === category.id
                        ? 'border-l-4'
                        : 'hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-900 dark:text-gray-100'
                    }`}
                    style={{
                      ...provided.draggableProps.style,
                      ...(currentCategory?.id === category.id ? {
                        backgroundColor: category.color + '20', // 20% opacity
                        borderLeftColor: category.color,
                        color: category.color
                      } : {})
                    }}
                  >
                    <span className="text-xl flex-shrink-0">{category.icon}</span>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-medium block truncate">
                        {category.name}
                      </span>
                      {category.subcategories && category.subcategories.length > 0 && (
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {category.subcategories.length} 个子分类
                        </span>
                      )}
                    </div>
                    {currentCategory?.id === category.id && (
                      <svg className="w-4 h-4 text-primary-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                    
                    {/* 拖拽指示器 */}
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                      <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
                      </svg>
                    </div>
                  </button>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>

      {/* 右键上下文菜单 */}
      <ContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        items={contextMenu.category ? getCategoryContextMenuItems(contextMenu.category) : []}
        onClose={closeContextMenu}
      />

      {/* 编辑分类模态框 */}
      <EditCategoryModal
        isOpen={editModalOpen}
        onClose={() => {
          setEditModalOpen(false)
          setSelectedCategory(null)
        }}
        category={selectedCategory}
      />

      {/* 删除分类模态框 */}
      <DeleteCategoryModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false)
          setSelectedCategory(null)
        }}
        category={selectedCategory}
      />
    </>
  )
}