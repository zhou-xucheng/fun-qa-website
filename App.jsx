import { Routes, Route, useNavigate } from 'react-router-dom'
import { lazy, Suspense, useState, useEffect } from 'react'
import Header from './components/Header'
import Footer from './components/Footer'
import HomeSkeleton from './components/Skeleton.jsx'
import { useTheme } from './hooks/useTheme'

// 路由懒加载
const Home = lazy(() => import('./pages/Home'))
const QuestionDetail = lazy(() => import('./pages/QuestionDetail'))
const AskQuestion = lazy(() => import('./pages/AskQuestion'))
const UserProfile = lazy(() => import('./pages/UserProfile'))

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
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  )
}

export default App
