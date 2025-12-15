import { useEffect, useRef } from 'react'

export interface ContextMenuItem {
  id: string
  label: string
  icon?: React.ReactNode
  onClick: () => void
  disabled?: boolean
  destructive?: boolean
  separator?: boolean
}

interface ContextMenuProps {
  isOpen: boolean
  position: { x: number; y: number }
  items: ContextMenuItem[]
  onClose: () => void
}

export function ContextMenu({ isOpen, position, items, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  // 处理点击外部关闭菜单
  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    // 延迟添加事件监听器，避免立即触发
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleEscape)
    }, 0)

    return () => {
      clearTimeout(timer)
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen, onClose])

  // 调整菜单位置，确保不超出视窗
  const adjustPosition = () => {
    if (!menuRef.current) return position

    const rect = menuRef.current.getBoundingClientRect()
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight

    let { x, y } = position

    // 如果菜单超出右边界，向左调整
    if (x + rect.width > viewportWidth) {
      x = viewportWidth - rect.width - 10
    }

    // 如果菜单超出下边界，向上调整
    if (y + rect.height > viewportHeight) {
      y = viewportHeight - rect.height - 10
    }

    // 确保不超出左边界和上边界
    x = Math.max(10, x)
    y = Math.max(10, y)

    return { x, y }
  }

  if (!isOpen) return null

  const adjustedPosition = adjustPosition()

  return (
    <>
      {/* 背景遮罩 */}
      <div className="fixed inset-0 z-40" />
      
      {/* 上下文菜单 */}
      <div
        ref={menuRef}
        className="fixed z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-1 min-w-[160px]"
        style={{
          left: adjustedPosition.x,
          top: adjustedPosition.y,
        }}
      >
        {items.map((item) => (
          <div key={item.id}>
            {item.separator ? (
              <div className="border-t border-gray-200 dark:border-gray-700 my-1" />
            ) : (
              <button
                onClick={() => {
                  if (!item.disabled) {
                    item.onClick()
                    onClose()
                  }
                }}
                disabled={item.disabled}
                className={`w-full px-3 py-2 text-left text-sm flex items-center space-x-2 transition-colors ${
                  item.disabled
                    ? 'text-gray-400 dark:text-gray-600 cursor-not-allowed'
                    : item.destructive
                    ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
              >
                {item.icon && (
                  <span className="flex-shrink-0 w-4 h-4">
                    {item.icon}
                  </span>
                )}
                <span>{item.label}</span>
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  )
}