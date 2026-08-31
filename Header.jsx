import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Home, MessageCircle, Bell, User, LogIn, Menu, X, Search, Plus, ChevronDown, LogOut, Sun, Moon, ShieldCheck } from 'lucide-react'
import NotificationCenter from './NotificationCenter'
import { authStore, api } from './clientApi.js'
import { APP_INFO } from './constants.js'
import { useTheme } from './useTheme'

export default function Header() {
  const quickLoginEnabled = import.meta.env.VITE_ALLOW_QUICK_LOGIN === 'true'
  const navigate = useNavigate()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [loginMode, setLoginMode] = useState('login') // 'quick' | 'login' | 'register'
  const [loginData, setLoginData] = useState({ username: '', password: '' })
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

  const notificationRef = useRef(null)
  const userMenuRef = useRef(null)

  const user = authStore.getUser()
  const isLoggedIn = !!authStore.getToken()
  const { isDark, toggleTheme } = useTheme()

  // 点击外部关闭菜单
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShowNotifications(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // 监听用户变化
  useEffect(() => {
    const checkUser = () => {
      if (authStore.getToken() && !authStore.getUser()) {
        api.getCurrentUser().then(r => {
          if (r?.success) authStore.setUser(r.data)
        }).catch(() => {})
      }
    }
    checkUser()
  }, [])

  const handleLogin = async (e) => {
    e.preventDefault()
    if (!loginData.username.trim()) {
      setLoginError('请输入用户名')
      return
    }
    setLoginError('')
    setLoginLoading(true)
    try {
      let r
      if (loginMode === 'register') {
        r = await api.register(loginData.username, loginData.password)
      } else if (loginMode === 'login') {
        r = await api.login(loginData.username, loginData.password)
      } else {
        r = await api.quickLogin(loginData.username)
      }
      if (r?.success) {
        authStore.setToken(r.data.token)
        authStore.setUser(r.data.user)
        setShowLoginModal(false)
        setLoginData({ username: '', password: '' })
        setLoginError('')
      } else {
        setLoginError(r?.message || '登录失败')
      }
    } catch (err) {
      setLoginError(err.response?.data?.message || '网络错误，请重试')
    } finally {
      setLoginLoading(false)
    }
  }

  const handleLogout = () => {
    authStore.logout()
    setShowUserMenu(false)
    navigate('/')
  }

  return (
    <>
      <header className="sticky top-0 z-50 bg-gradient-to-r from-[#0a0a0f] via-[#1a1a2e] to-[#0a0a0f] border-b border-gray-800 backdrop-blur-lg">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-2">
              <span className="text-3xl">🎭</span>
              <div>
                <span className="text-xl font-black bg-gradient-to-r from-neon-pink via-neon-purple to-neon-cyan bg-clip-text text-transparent hidden sm:block">
                  {APP_INFO.name}
                </span>
                <div className="text-[10px] text-gray-500 -mt-1 tracking-wider">{APP_INFO.tagline}</div>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-6">
              <Link to="/" className="flex items-center gap-2 text-gray-300 hover:text-neon-cyan transition-colors">
                <Home size={18} /> 首页
              </Link>
              <Link to="/?tab=hot" className="flex items-center gap-2 text-gray-300 hover:text-neon-cyan transition-colors">
                <MessageCircle size={18} /> 热门
              </Link>
            </nav>

            <div className="flex items-center gap-3">
              <button onClick={() => { const q = prompt('🔍 搜索整活:'); if (q) navigate(`/?q=${encodeURIComponent(q)}`) }}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-gray-200 transition-all"
                aria-label="搜索">
                <Search size={20} />
              </button>

              <button onClick={toggleTheme}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-neon-yellow transition-all"
                aria-label={isDark ? '切换到浅色模式' : '切换到深色模式'}>
                {isDark ? <Sun size={20} /> : <Moon size={20} />}
              </button>

              <Link to="/ask" className="btn-neon-pink hidden sm:flex items-center gap-2">
                <Plus size={18} /> 发布整活
              </Link>

              <div className="relative" ref={notificationRef}>
                <button onClick={() => setShowNotifications(!showNotifications)}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-gray-200 transition-all relative">
                  <Bell size={20} />
                  {isLoggedIn && <span className="absolute top-1 right-1 w-2 h-2 bg-neon-pink rounded-full animate-pulse" />}
                </button>
                {showNotifications && <NotificationCenter onClose={() => setShowNotifications(false)} />}
              </div>

              {isLoggedIn ? (
                <div className="relative" ref={userMenuRef}>
                  <button onClick={() => setShowUserMenu(!showUserMenu)}
                    className="flex items-center gap-2 p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-all">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-neon-pink to-neon-purple flex items-center justify-center text-lg">
                      {user?.avatar || '👤'}
                    </div>
                    <ChevronDown size={16} className="text-gray-400" />
                  </button>
                  {showUserMenu && (
                    <div className="absolute right-0 mt-2 w-56 bg-[#1a1a2e] rounded-xl border border-gray-800 shadow-xl animate-slide-up">
                      <div className="p-4 border-b border-gray-800">
                        <p className="font-medium text-gray-200">{user?.username || '用户'}</p>
                        <p className="text-sm text-neon-purple">{user?.levelTitle || '整活小白'}</p>
                      </div>
                      <div className="p-2">
                        <Link to={`/user/${user?.id || 1}`}
                          className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-white/5 text-gray-300 transition-colors"
                          onClick={() => setShowUserMenu(false)}>
                          <User size={18} /> 我的主页
                        </Link>
                        <Link to="/admin"
                          className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-white/5 text-amber-300 transition-colors"
                          onClick={() => setShowUserMenu(false)}>
                          <ShieldCheck size={18} /> 社区治理台
                        </Link>
                        <button onClick={handleLogout}
                          className="w-full flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-white/5 text-red-400 transition-colors">
                          <LogOut size={18} /> 退出登录
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <button onClick={() => { setLoginMode('login'); setShowLoginModal(true) }}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 transition-all">
                  <LogIn size={18} />
                  <span className="hidden sm:inline">登录</span>
                </button>
              )}

              <button onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="md:hidden p-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400">
                {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>

          {isMenuOpen && (
            <div className="md:hidden py-4 border-t border-gray-800 animate-slide-up">
              <nav className="flex flex-col gap-2">
                <Link to="/" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-white/5 text-gray-300" onClick={() => setIsMenuOpen(false)}>
                  <Home size={18} /> 首页
                </Link>
                <Link to="/ask" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-white/5 text-neon-cyan" onClick={() => setIsMenuOpen(false)}>
                  <Plus size={18} /> 发布整活
                </Link>
                {!isLoggedIn && (
                  <button onClick={() => { setLoginMode('login'); setShowLoginModal(true); setIsMenuOpen(false) }}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-white/5 text-gray-300">
                    <LogIn size={18} /> 登录
                  </button>
                )}
              </nav>
            </div>
          )}
        </div>
      </header>

      {/* 登录/注册弹窗 */}
      {showLoginModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70" onClick={() => setShowLoginModal(false)}>
          <div className="bg-gradient-to-br from-[#1a1a2e] to-[#16213e] rounded-2xl p-6 w-full max-w-sm border border-gray-800 animate-bounce-in relative"
            onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setShowLoginModal(false)} className="absolute top-4 right-4 text-gray-500 hover:text-gray-300">
              <X size={20} />
            </button>

            <div className="text-center mb-6">
              <div className="text-4xl mb-2">🎭</div>
              <h2 className="text-xl font-black text-gray-200">
                {loginMode === 'register' ? '加入整活' : loginMode === 'login' ? '账号登录' : '快速入场'}
              </h2>
              <p className="text-gray-500 text-xs mt-1">
                {loginMode === 'register' ? '创建账号开始整活之旅' : loginMode === 'login' ? '已有账号？直接登录' : '随便起个名字就能进来整活'}
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-3">
              <input type="text" placeholder="给自己起个沙雕名字"
                className="input-cyber w-full"
                value={loginData.username}
                onChange={e => setLoginData({ ...loginData, username: e.target.value })} />
              {loginMode !== 'quick' && (
                <input type="password" placeholder={loginMode === 'register' ? '密码（8–72 位）' : '密码'}
                  className="input-cyber w-full"
                  minLength={loginMode === 'register' ? 8 : undefined}
                  maxLength={72}
                  required
                  value={loginData.password}
                  onChange={e => setLoginData({ ...loginData, password: e.target.value })} />
              )}
              {loginError && (
                <p className="text-xs text-red-400 text-center">{loginError}</p>
              )}
              <button type="submit" disabled={loginLoading}
                className="btn-neon-pink w-full">
                {loginLoading ? '进入中...' : loginMode === 'register' ? '创建账号' : loginMode === 'login' ? '登录' : '🎭 随便进去看看'}
              </button>
            </form>

            <div className="mt-4 text-center space-y-2">
              {loginMode === 'quick' && (
                <button onClick={() => setLoginMode('login')} className="text-xs text-gray-500 hover:text-neon-cyan transition">
                  已有账号？登录 →
                </button>
              )}
              {loginMode === 'login' && (
                <>
                  <button onClick={() => setLoginMode('register')} className="text-xs text-gray-500 hover:text-neon-cyan transition block w-full">
                    没有账号？立即注册 →
                  </button>
                  {quickLoginEnabled && (
                    <button onClick={() => setLoginMode('quick')} className="text-xs text-gray-600 hover:text-gray-400 transition block w-full">
                      ← 本地演示快速入场
                    </button>
                  )}
                </>
              )}
              {loginMode === 'register' && (
                <button onClick={() => setLoginMode('login')} className="text-xs text-gray-500 hover:text-neon-cyan transition">
                  已有账号？登录 →
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
