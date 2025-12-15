import { useEffect, useState } from 'react'
import { Droppable, Draggable, DropResult } from 'react-beautiful-dnd'
import { useAppStore, Bookmark } from '../stores/appStore'
import { BookmarkCard } from '../components/BookmarkCard'
import { AddBookmarkModal } from '../components/AddBookmarkModal'
import { EditBookmarkModal } from '../components/EditBookmarkModal'
import { DeleteBookmarkModal } from '../components/DeleteBookmarkModal'
import { AddSubcategoryModal } from '../components/AddSubcategoryModal'
import { bookmarkService } from '../services/api'

// 防重复处理的标记
let isProcessingDrag = false
let lastDragId = ''

// 导出书签拖拽处理函数 - 插入排序模式
export const handleBookmarkDragEnd = async (result: DropResult, currentSubcategory: any, bookmarks: any[], setBookmarks: any) => {
  // 生成唯一的拖拽ID来防止重复处理
  const dragId = `${result.draggableId}-${result.source.index}-${result.destination?.index}-${Date.now()}`
  
  // 防重复处理
  if (isProcessingDrag || lastDragId === dragId) {
    return
  }
  
  lastDragId = dragId
  
  const { destination, source } = result

  // 基本验证
  if (!destination || 
      (destination.droppableId === source.droppableId && destination.index === source.index) ||
      source.droppableId !== 'bookmarks' || 
      destination.droppableId !== 'bookmarks' ||
      !currentSubcategory) {
    return
  }
  
  // 设置处理标记
  isProcessingDrag = true

  try {
    // 获取当前子分类的书签，按order排序
    const currentBookmarks = bookmarks
      .filter(bookmark => bookmark.subcategoryId === currentSubcategory.id)
      .sort((a, b) => a.order - b.order)

    // 验证索引范围（书签从索引0开始）
    if (source.index < 0 || destination.index < 0 || 
        source.index >= currentBookmarks.length || 
        destination.index >= currentBookmarks.length) {
      return
    }

    // 获取源书签
    const sourceBookmark = currentBookmarks[source.index]

    // 验证源书签存在性和有效性
    if (!sourceBookmark || sourceBookmark.id !== result.draggableId) {
      return
    }

    // 如果拖拽到相同位置，直接返回
    if (source.index === destination.index) {
      return
    }

    // 插入排序逻辑：将书签插入到指定位置
    const reorderedBookmarks = [...currentBookmarks]
    
    // 移除源书签
    reorderedBookmarks.splice(source.index, 1)
    
    // 在目标位置插入源书签
    reorderedBookmarks.splice(destination.index, 0, sourceBookmark)

    // 重新分配order值（从0开始，间隔为10，便于后续插入）
    const updatedBookmarksWithNewOrder = reorderedBookmarks.map((bookmark, index) => ({
      ...bookmark,
      order: index * 10
    }))

    // 乐观更新：立即更新本地状态
    const updatedBookmarks = bookmarks.map(bookmark => {
      // 如果是当前子分类的书签，使用新的order
      const updatedBookmark = updatedBookmarksWithNewOrder.find(b => b.id === bookmark.id)
      if (updatedBookmark) {
        return { ...bookmark, order: updatedBookmark.order }
      }
      return bookmark
    })

    // 更新本地状态
    setBookmarks(updatedBookmarks)

    // 批量更新所有受影响书签的order到后端（静默更新）
    const updatePromises = updatedBookmarksWithNewOrder.map(bookmark => 
      bookmarkService.updateBookmarkOrder(bookmark.id, bookmark.order)
    )

    await Promise.all(updatePromises)
    
  } catch (error) {
    console.error('拖拽更新失败:', error)
    // 如果更新失败，恢复原始状态（但不重新加载，避免闪烁）
  } finally {
    // 清除处理标记
    setTimeout(() => {
      isProcessingDrag = false
    }, 100)
  }
}

export function HomePage() {
  const { 
    currentCategory, 
    currentSubcategory, 
    searchQuery, 
    bookmarks,
    filteredBookmarks,
    loadBookmarks,
    isAuthenticated
  } = useAppStore()
  const [error, setError] = useState<string | null>(null)
  const [showAddBookmarkModal, setShowAddBookmarkModal] = useState(false)
  const [showEditBookmarkModal, setShowEditBookmarkModal] = useState(false)
  const [showDeleteBookmarkModal, setShowDeleteBookmarkModal] = useState(false)
  const [showAddSubcategoryModal, setShowAddSubcategoryModal] = useState(false)
  const [selectedBookmark, setSelectedBookmark] = useState<Bookmark | null>(null)
  const [isDragEnabled, setIsDragEnabled] = useState(false)

  // 获取当前子分类的书签，按order排序
  const currentBookmarks = currentSubcategory 
    ? bookmarks
        .filter(bookmark => bookmark.subcategoryId === currentSubcategory.id)
        .sort((a, b) => a.order - b.order)
    : []

  // 当用户认证状态改变或选择的子分类改变时加载书签
  useEffect(() => {
    if (isAuthenticated) {
      loadBookmarks().catch((err) => {
        console.error('加载书签失败:', err)
        setError('加载书签失败，请稍后重试')
      })
    }
  }, [isAuthenticated, loadBookmarks])

  // 延迟启用拖拽，避免初始化问题
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsDragEnabled(true)
    }, 100)
    return () => clearTimeout(timer)
  }, [currentSubcategory])

  // 处理书签编辑
  const handleEditBookmark = (bookmark: Bookmark) => {
    setSelectedBookmark(bookmark)
    setShowEditBookmarkModal(true)
  }

  // 处理书签删除
  const handleDeleteBookmark = (bookmark: Bookmark) => {
    setSelectedBookmark(bookmark)
    setShowDeleteBookmarkModal(true)
  }

  // 处理添加书签
  const handleAddBookmark = () => {
    if (currentSubcategory) {
      setShowAddBookmarkModal(true)
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
          {currentCategory ? currentCategory.name : '书签管理'}
        </h1>
        {currentSubcategory && (
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            {currentSubcategory.name}
          </p>
        )}
      </div>

      {/* Search Results or Category Content */}
      {searchQuery ? (
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
            搜索结果: "{searchQuery}"
          </h2>
          
          {/* 搜索结果网格 */}
          {filteredBookmarks.length > 0 ? (
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                找到 {filteredBookmarks.length} 个结果
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4">
                {filteredBookmarks.map((bookmark) => (
                  <BookmarkCard
                    key={bookmark.id}
                    bookmark={bookmark}
                    searchQuery={searchQuery}
                    onEdit={handleEditBookmark}
                    onDelete={handleDeleteBookmark}
                  />
                ))}
              </div>
            </div>
          ) : (
            /* 无搜索结果状态 */
            <div className="text-center py-12">
              <div className="text-gray-500 dark:text-gray-400">
                <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
                  未找到相关书签
                </h3>
                <p className="text-sm mb-4">
                  尝试使用不同的关键词或检查拼写
                </p>
                <div className="text-xs text-gray-400 space-y-1">
                  <p>搜索提示：</p>
                  <p>• 尝试使用更简短的关键词</p>
                  <p>• 检查关键词的拼写</p>
                  <p>• 尝试使用同义词</p>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div>
          {currentCategory ? (
            <div>
              {/* Subcategory Tabs */}
              <div className="border-b border-gray-200 dark:border-gray-700 mb-4 sm:mb-6">
                <nav className="-mb-px flex space-x-4 sm:space-x-8 overflow-x-auto scrollbar-hide">
                  {currentCategory.subcategories.map((subcategory) => (
                    <button
                      key={subcategory.id}
                      className={`py-2 px-1 border-b-2 font-medium text-sm ${
                        currentSubcategory?.id === subcategory.id
                          ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                      }`}
                      onClick={() => useAppStore.getState().setCurrentSubcategory(subcategory)}
                    >
                      {subcategory.name}
                    </button>
                  ))}
                  <button 
                    className="py-2 px-1 border-b-2 border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-sm"
                    onClick={() => setShowAddSubcategoryModal(true)}
                  >
                    + 添加子分类
                  </button>
                </nav>
              </div>

              {/* 错误提示 */}
              {error && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-4">
                  <div className="flex">
                    <svg className="w-5 h-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
                  </div>
                </div>
              )}

              {/* 添加书签卡片 - 固定在第一行，占满整行 */}
              <div className="mb-6">
                <div 
                  className="card p-4 border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-primary-400 dark:hover:border-primary-500 transition-colors duration-200 cursor-pointer h-20 flex items-center justify-center w-full"
                  onClick={handleAddBookmark}
                >
                  <div className="flex items-center space-x-3 text-gray-500 dark:text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    <span className="text-base font-medium">添加新书签</span>
                  </div>
                </div>
              </div>

              {/* 书签卡片区域 - 精细拖拽布局 */}
              {isDragEnabled && currentBookmarks.length > 0 ? (
                <Droppable droppableId="bookmarks" direction="horizontal">
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className="relative"
                    >
                      {/* 拖拽容器 - 使用CSS Grid实现精确定位 */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4 min-h-[10rem]">
                        {/* 可拖拽的书签卡片 */}
                        {currentBookmarks.map((bookmark, index) => (
                          <Draggable key={bookmark.id} draggableId={bookmark.id} index={index}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={`relative group ${
                                  snapshot.isDragging 
                                    ? 'z-50 opacity-90' 
                                    : 'hover:shadow-lg'
                                } transition-all duration-200 ease-out`}
                                style={{
                                  ...provided.draggableProps.style,
                                  // 拖拽时的特殊处理
                                  transform: snapshot.isDragging 
                                    ? `${provided.draggableProps.style?.transform} rotate(2deg) scale(1.03)`
                                    : provided.draggableProps.style?.transform,
                                  zIndex: snapshot.isDragging ? 1000 : 'auto',
                                }}
                              >
                                {/* 拖拽指示器 */}
                                <div className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                  <div className="bg-white dark:bg-gray-800 rounded-full p-1 shadow-md border border-gray-200 dark:border-gray-600">
                                    <svg className="w-3 h-3 text-gray-500 hover:text-blue-500 dark:hover:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
                                    </svg>
                                  </div>
                                </div>

                                {/* 拖拽时的视觉效果 */}
                                {snapshot.isDragging && (
                                  <div className="absolute inset-0 bg-blue-100 dark:bg-blue-900/30 rounded-lg border-2 border-blue-400 dark:border-blue-500 flex items-center justify-center z-10">
                                    <div className="text-blue-600 dark:text-blue-400 text-sm font-medium">
                                      拖拽中
                                    </div>
                                  </div>
                                )}

                                <BookmarkCard
                                  bookmark={bookmark}
                                  onEdit={handleEditBookmark}
                                  onDelete={handleDeleteBookmark}
                                />
                              </div>
                            )}
                          </Draggable>
                        ))}
                      </div>

                      {/* React Beautiful DND 占位符 */}
                      {provided.placeholder}

                      {/* 拖拽状态指示 */}
                      {snapshot.isDraggingOver && (
                        <div className="absolute top-2 right-2 z-20 bg-blue-500 text-white text-xs px-2 py-1 rounded-full shadow-lg">
                          <div className="flex items-center space-x-1">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4" />
                            </svg>
                            <span>拖拽排序</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </Droppable>
              ) : (
                // 非拖拽模式的普通书签卡片 - FlexBox布局
                <div className="flex flex-wrap gap-3 sm:gap-4">
                  {currentBookmarks.map((bookmark) => (
                    <div 
                      key={bookmark.id}
                      className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.75rem)] xl:w-[calc(25%-0.75rem)] 2xl:w-[calc(20%-0.8rem)]"
                    >
                      <BookmarkCard
                        bookmark={bookmark}
                        onEdit={handleEditBookmark}
                        onDelete={handleDeleteBookmark}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* 空状态提示 */}
              {currentSubcategory && currentBookmarks.length === 0 && !error && (
                <div className="text-center py-8">
                  <div className="text-gray-500 dark:text-gray-400">
                    <svg className="w-12 h-12 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                    <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
                      暂无书签
                    </h3>
                    <p className="text-sm">
                      点击"添加书签"开始收藏您喜欢的网站
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="text-gray-500 dark:text-gray-400">
                <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
                  选择一个分类开始
                </h3>
                <p className="text-sm">
                  从左侧选择一个分类来查看和管理您的书签
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 添加书签模态框 */}
      {currentSubcategory && (
        <AddBookmarkModal
          isOpen={showAddBookmarkModal}
          onClose={() => setShowAddBookmarkModal(false)}
          subcategoryId={currentSubcategory.id}
        />
      )}

      {/* 编辑书签模态框 */}
      <EditBookmarkModal
        isOpen={showEditBookmarkModal}
        onClose={() => {
          setShowEditBookmarkModal(false)
          setSelectedBookmark(null)
        }}
        bookmark={selectedBookmark}
      />

      {/* 删除书签模态框 */}
      <DeleteBookmarkModal
        isOpen={showDeleteBookmarkModal}
        onClose={() => {
          setShowDeleteBookmarkModal(false)
          setSelectedBookmark(null)
        }}
        bookmark={selectedBookmark}
      />

      {/* 添加子分类模态框 */}
      {currentCategory && (
        <AddSubcategoryModal
          isOpen={showAddSubcategoryModal}
          onClose={() => setShowAddSubcategoryModal(false)}
          categoryId={currentCategory.id}
        />
      )}
    </div>
  )
}