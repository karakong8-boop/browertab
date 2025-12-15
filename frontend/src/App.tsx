import { Routes, Route } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ToastContainer } from './components/Toast'
import { useThemeStore } from './stores/themeStore'
import { useAppStore } from './stores/appStore'
import { useEffect } from 'react'

function App() {
  const { initializeTheme } = useThemeStore()
  const { initializeAuth } = useAppStore()

  // 初始化应用状态
  useEffect(() => {
    initializeTheme()
    initializeAuth()
  }, [initializeTheme, initializeAuth])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
        <Routes>
          {/* 公开路由 */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          
          {/* 受保护的路由 */}
          <Route path="/" element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }>
            <Route index element={<HomePage />} />
          </Route>
        </Routes>
        
        {/* 全局Toast通知 */}
        <ToastContainer />
      </div>
    </ErrorBoundary>
  )
}

export default App