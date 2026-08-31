import { Routes, Route, useNavigate } from 'react-router-dom'
import { lazy, Suspense, useState, useEffect } from 'react'
import Header from './Header'
import Footer from './Footer'
import HomeSkeleton from './Skeleton.jsx'
import { useTheme } from './useTheme'

// 路由懒加载
const Home = lazy(() => import('./Home'))
const QuestionDetail = lazy(() => import('./QuestionDetail'))
const AskQuestion = lazy(() => import('./AskQuestion'))
const UserProfile = lazy(() => import('./UserProfile'))
const AdminConsole = lazy(() => import('./AdminConsole'))

// 懒加载兜底
const PageLoader = () => (
  <div className="max-w-6xl mx-auto px-4 py-8">
    <HomeSkeleton />
  </div>
)

function App() {
  useTheme()

  // 键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e) => {
      // G + H = 首页, G + Q = 提问, / = 搜索
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault()
        const searchBtn = document.querySelector('button[aria-label*="搜索"]') || document.querySelector('button:has([data-lucide="search"])')
        if (searchBtn) searchBtn.click()
      }
      if (e.key === 'Escape') {
        document.activeElement?.blur?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <div className="min-h-screen flex flex-col bg-base">
      <Header />
      <main className="flex-1">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/question/:id" element={<QuestionDetail />} />
            <Route path="/ask" element={<AskQuestion />} />
            <Route path="/user/:id" element={<UserProfile />} />
            <Route path="/admin" element={<AdminConsole />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  )
}

export default App
