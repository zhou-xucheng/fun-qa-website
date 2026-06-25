import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, MessageCircle, ThumbsUp, Calendar, Clock, TrendingUp, User, Share2, Star, Award, Sparkles } from 'lucide-react'
import { api, authStore } from '../utils/api.js'
import { copyToClipboard } from '../utils/helpers.js'

const LEVEL_COLORS = ['text-gray-400', 'text-amber-400', 'text-orange-400', 'text-blue-400', 'text-purple-400', 'text-yellow-400']
const LEVEL_ICONS = ['🌱', '⭐', '🔥', '💎', '🏆', '👑']

const ACHIEVEMENTS = [
  { id: 'first_q', name: '初出茅庐', desc: '发布第一个问题', icon: '🎯' },
  { id: 'first_a', name: '热心市民', desc: '发布第一个回答', icon: '💬' },
  { id: 'hot_q', name: '热门话题', desc: '问题获得100+点赞', icon: '🔥' },
  { id: 'hot_a', name: '神回复', desc: '回答获得50+点赞', icon: '✨' },
  { id: 'active', name: '整活达人', desc: '连续7天活跃', icon: '💪' },
  { id: 'expert', name: '领域专家', desc: '某个分类发布20+内容', icon: '🎖️' },
]

export default function UserProfile() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('questions')
  const [copied, setCopied] = useState(false)

  const user = authStore.getUser()
  const isMe = user && data && user.id === data.user?.id

  const handleShare = () => {
    const url = `${window.location.origin}/user/${id}`
    copyToClipboard(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }

  useEffect(() => {
    if (!id) return
    setLoading(true)
    api.getUser(id).then(r => {
      if (r?.success) setData(r.data)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-6 w-24 bg-gray-800 rounded" />
          <div className="card-neon p-6 flex gap-6">
            <div className="w-24 h-24 bg-gray-800 rounded-full" />
            <div className="flex-1 space-y-3">
              <div className="h-6 bg-gray-800 rounded w-1/3" />
              <div className="h-4 bg-gray-800 rounded w-1/4" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!data || !data.user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="text-6xl mb-4">🤷</div>
        <p className="text-gray-400">这个整活人不存在</p>
        <Link to="/" className="btn-neon-pink mt-4 inline-flex items-center gap-2">← 返回首页</Link>
      </div>
    )
  }

  const u = data.user
  const stats = data
  const lv = stats.level || {}
  const lvIdx = LEVEL_COLORS.indexOf(lv.color) || 0

  const getAchievements = () => {
    const unlocked = []
    if (stats.questionCount > 0) unlocked.push(ACHIEVEMENTS[0])
    if (stats.answerCount > 0) unlocked.push(ACHIEVEMENTS[1])
    if (stats.upvoteCount >= 100) unlocked.push(ACHIEVEMENTS[2])
    if (stats.upvoteCount >= 50) unlocked.push(ACHIEVEMENTS[3])
    return unlocked
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <Link to="/" className="inline-flex items-center gap-2 text-gray-400 hover:text-neon-cyan transition-colors mb-6">
        <ArrowLeft size={20} /> 返回首页
      </Link>

      {/* 用户信息卡 */}
      <div className="card-neon p-6 mb-6" style={{ background: 'linear-gradient(135deg, #1a0a2e, #0a1a2e)' }}>
        <div className="flex flex-col md:flex-row gap-6">
          <div className="flex-shrink-0 text-center">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-neon-pink to-neon-purple flex items-center justify-center text-5xl">
              {u.avatar || '😂'}
            </div>
            {lv.icon && <div className="text-3xl mt-2">{lv.icon}</div>}
          </div>

          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-black text-gray-200">{u.username}</h1>
                  {lv.title && (
                    <span className={`px-3 py-1 rounded-full bg-white/5 text-xs font-bold ${lv.color || 'text-gray-400'}`}>
                      {lv.icon} {lv.title}
                    </span>
                  )}
                </div>
                <button onClick={handleShare}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-neon-cyan transition text-sm">
                  <Share2 size={14} />{copied ? '已复制' : '分享'}
                </button>
              </div>
              {u.bio && <p className="text-gray-500 text-sm mb-4">{u.bio}</p>}

            {/* 声望进度条 */}
            {lv.reputation !== undefined && (
              <div className="mb-5">
                <div className="flex justify-between text-xs text-gray-500 mb-1.5">
                  <span>声望 <span className="font-bold text-neon-yellow">{lv.reputation?.toLocaleString()}</span></span>
                  {lv.nextTitle
                    ? <span>下一级: {lv.nextTitle} ({lv.progress}%)</span>
                    : <span className="text-neon-yellow">已满级！👑</span>}
                </div>
                <div className="h-2 bg-dark-lighter rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-neon-pink to-neon-purple transition-all"
                    style={{ width: `${lv.progress || 100}%`, boxShadow: '0 0 10px #9b5de588' }} />
                </div>
              </div>
            )}

            {/* 统计 */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-neon-purple/20 bg-dark-lighter p-3 text-center">
                <div className="text-xl font-black text-neon-pink">{stats.questionCount || 0}</div>
                <div className="text-[11px] text-gray-600 mt-0.5">问题</div>
              </div>
              <div className="rounded-xl border border-neon-purple/20 bg-dark-lighter p-3 text-center">
                <div className="text-xl font-black text-neon-cyan">{stats.answerCount || 0}</div>
                <div className="text-[11px] text-gray-600 mt-0.5">回答</div>
              </div>
              <div className="rounded-xl border border-neon-purple/20 bg-dark-lighter p-3 text-center">
                <div className="text-xl font-black text-neon-yellow">{stats.upvoteCount || 0}</div>
                <div className="text-[11px] text-gray-600 mt-0.5">获赞</div>
              </div>
              <div className="rounded-xl border border-neon-purple/20 bg-dark-lighter p-3 text-center">
                <div className="text-xl font-black text-neon-orange">{stats.totalViews || 0}</div>
                <div className="text-[11px] text-gray-600 mt-0.5">浏览</div>
              </div>
            </div>

            {/* 成就徽章 */}
            <div className="mt-5">
              <div className="flex items-center gap-2 mb-3">
                <Award size={14} className="text-neon-yellow" />
                <span className="text-xs font-bold text-gray-400">获得成就</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {getAchievements().map(achievement => (
                  <div key={achievement.id} className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-neon-yellow/10 border border-neon-yellow/30 text-xs">
                    <span>{achievement.icon}</span>
                    <span className="text-neon-yellow">{achievement.name}</span>
                  </div>
                ))}
                {getAchievements().length === 0 && (
                  <span className="text-xs text-gray-600">还没有获得任何成就</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tab 切换 */}
      <div className="flex gap-1 mb-6 border-b border-gray-800">
        {[
          { key: 'questions', label: '我的问题', icon: MessageCircle },
          { key: 'answers', label: '我的回答', icon: ThumbsUp },
        ].map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-all ${
              tab === t.key ? 'border-neon-pink text-neon-pink' : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}>
            <t.icon size={16} />{t.label}
          </button>
        ))}
      </div>

      {/* 内容 */}
      {tab === 'questions' && (
        <div className="space-y-4">
          {data.questions?.length > 0 ? data.questions.map((q, i) => (
            <Link key={q.id} to={`/question/${q.id}`}
              className="card-neon p-5 block hover:border-neon-pink/60 transition group">
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <p className="font-bold text-gray-200 group-hover:text-neon-pink transition line-clamp-1">{q.title}</p>
                  <p className="text-xs text-gray-600 mt-1 flex items-center gap-3">
                    <span className="flex items-center gap-1"><ThumbsUp size={11} className="text-neon-pink" />{q.upvoteCount || 0}</span>
                    <span className="flex items-center gap-1"><MessageCircle size={11} className="text-neon-cyan" />{q.answerCount || 0}</span>
                    <span className="flex items-center gap-1"><Clock size={11} />{q.timeAgo}</span>
                  </p>
                </div>
              </div>
            </Link>
          )) : (
            <div className="card-neon p-8 text-center">
              <div className="text-5xl mb-3">🤷</div>
              <p className="text-gray-400">还没有发布过问题</p>
              {isMe && <Link to="/ask" className="btn-neon-pink mt-3 inline-flex items-center gap-2">去整活</Link>}
            </div>
          )}
        </div>
      )}

      {tab === 'answers' && (
        <div className="space-y-4">
          {data.answers?.length > 0 ? data.answers.map((a, i) => (
            <Link key={a.id} to={`/question/${a.questionId}`}
              className="card-neon p-5 block hover:border-neon-cyan/60 transition group">
              <p className="font-bold text-gray-200 group-hover:text-neon-cyan transition line-clamp-2 mb-2">{a.questionTitle}</p>
              <p className="text-sm text-gray-500 line-clamp-2 mb-2">{a.content}</p>
              <span className="text-xs text-gray-600 flex items-center gap-3">
                <span className="flex items-center gap-1"><ThumbsUp size={11} className="text-neon-pink" />{a.upvoteCount || 0}</span>
                <Clock size={11} />{a.timeAgo}
              </span>
            </Link>
          )) : (
            <div className="card-neon p-8 text-center">
              <div className="text-5xl mb-3">🤔</div>
              <p className="text-gray-400">还没有回答过问题</p>
              <Link to="/" className="btn-neon-cyan mt-3 inline-flex items-center gap-2">去抢沙发</Link>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
