import { useState, useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { DragDropContext, DropResult } from 'react-beautiful-dnd'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { handleCategoryDragEnd } from './CategoryList'
import { handleBookmarkDragEnd } from '../pages/HomePage'
import { useAppStore } from '../stores/appStore'

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { 
    categories, 
    setCategories, 
    bookmarks, 
    setBookmarks, 
    currentSubcategory,
    loadBookmarks 
  } = useAppStore()

  // 检测屏幕尺寸
  useEffect(() => {
    const checkScreenSize = () => {
      setIsMobile(window.innerWidth < 768)
      // 在桌面端默认打开侧边栏，移动端默认关闭
      if (window.innerWidth >= 768) {
        setSidebarOpen(true)
      } else {
        setSidebarOpen(false)
      }
    }

    checkScreenSize()
    window.addEventListener('resize', checkScreenSize)
    return () => window.removeEventListener('resize', checkScreenSize)
  }, [])

  // 移动端点击遮罩关闭侧边栏
  const closeSidebar = () => {
    if (isMobile) {
      setSidebarOpen(false)
    }
  }

  // 统一的拖拽处理函数
  const handleDragEnd = async (result: DropResult) => {
    const { source } = result

    console.log('🎯 Layout拖拽事件:', {
      droppableId: source.droppableId,
      sourceIndex: source.index,
      destinationIndex: result.destination?.index
    })

    // 根据droppableId判断是分类拖拽还是书签拖拽
    if (source.droppableId === 'categories') {
      // 处理分类拖拽
      console.log('📂 处理分类拖拽')
      await handleCategoryDragEnd(result, categories, setCategories, setError)
    } else if (source.droppableId === 'bookmarks') {
      // 处理书签拖拽
      console.log('🔖 处理书签拖拽')
      await handleBookmarkDragEnd(result, currentSubcategory, bookmarks, setBookmarks)
    } else {
      console.log('❓ 未知的拖拽类型:', source.droppableId)
    }
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="flex h-screen bg-gray-50 dark:bg-gray-900">
      {/* 移动端遮罩层 */}
      {isMobile && sidebarOpen && (
        <div 
          className="fixed inset-0 z-20 bg-black bg-opacity-50 transition-opacity"
          onClick={closeSidebar}
        />
      )}
      
      {/* 侧边栏 */}
      <div className={`
        ${isMobile ? 'fixed' : 'relative'} 
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        ${isMobile ? 'z-30' : 'z-10'}
        transition-transform duration-300 ease-in-out
        ${isMobile ? 'w-80' : 'w-64'}
      `}>
        <Sidebar onClose={closeSidebar} />
      </div>
      
      {/* 主内容区域 */}
      <div className={`
        flex-1 flex flex-col overflow-hidden
        ${!isMobile && sidebarOpen ? 'ml-0' : 'ml-0'}
        transition-all duration-300 ease-in-out
      `}>
        <Header 
          onMenuClick={() => setSidebarOpen(!sidebarOpen)}
          sidebarOpen={sidebarOpen}
        />
        <main className="flex-1 overflow-auto p-3 sm:p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
    </DragDropContext>
  )
}