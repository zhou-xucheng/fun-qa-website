import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Eye, ThumbsUp, Clock, Flame, Search, X, RefreshCw, Dice1, Sparkles, Brain, Share2, Trophy } from 'lucide-react'
import { api } from '../utils/api.js'
import HomeSkeleton from '../components/Skeleton.jsx'
import Highlight from '../components/Highlight'
import {
  BANNER_QUOTES, MOYU_QUOTES, LEAVE_TEMPLATES, VERSAILLES_TEMPLATES,
  TOXIC_QUOTES, DICE_CHALLENGES, LUCK_TEST_QUESTIONS,
  CATEGORIES, getCategoryConfig, FUNNY_EMOJIS, USER_AVATARS,
  FUNNY_ANSWERS, getLuckResult
} from '../utils/constants.js'
import { pickRandom, copyToClipboard } from '../utils/helpers.js'
import { STORAGE_KEYS } from '../config.js'

function DailyQuestionCard({ question }) {
  if (!question) return null
  const catConfig = getCategoryConfig(question.category)
  const handleShare = () => {
    const url = `${window.location.origin}/question/${question.id}`
    if (navigator.share) {
      navigator.share({ title: question.title, text: '来看看这个整活', url })
    } else {
      copyToClipboard(url).then(() => alert('链接已复制！'))
    }
  }
  return (
    <div className="card-neon p-5 border border-neon-yellow/30 hover-glow-yellow relative overflow-hidden">
      <div className="absolute top-0 right-0 w-20 h-20 opacity-10 pointer-events-none text-6xl">🌟</div>
      <div className="flex items-center gap-2 mb-3">
        <h3 className="font-black text-sm neon-text-yellow flex items-center gap-2">
          <Sparkles size={14} />今日精选
        </h3>
        <span className="text-[10px] text-gray-600 bg-dark-lighter px-2 py-0.5 rounded-full">每日更新</span>
      </div>
      <Link to={`/question/${question.id}`} className="block">
        <h4 className="text-base font-bold text-gray-200 mb-2 line-clamp-2 group-hover:text-neon-yellow transition">
          {question.title}
        </h4>
        <p className="text-xs text-gray-500 line-clamp-2">{question.content}</p>
      </Link>
      <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-800">
        <div className="flex items-center gap-3">
          <span className={`text-[10px] px-2 py-0.5 rounded-md border font-bold ${catConfig.tagClass}`}>
            {catConfig.icon} {catConfig.name}
          </span>
          <span className="text-[10px] text-gray-600 flex items-center gap-1">
            <ThumbsUp size={11} />{question.upvoteCount}
          </span>
        </div>
        <button onClick={handleShare} className="text-xs text-gray-500 hover:text-neon-cyan transition flex items-center gap-1">
          <Share2 size={12} /> 分享
        </button>
      </div>
    </div>
  )
}

function HotTopicsRanking({ topics }) {
  return (
    <div className="card-neon p-5">
      <div className="flex items-center gap-2 mb-4">
        <Flame size={18} className="neon-text-orange" />
        <h3 className="font-black text-sm neon-text-orange">热门话题</h3>
      </div>
      <div className="space-y-2">
        {topics.slice(0, 6).map((topic, i) => (
          <div key={topic.id || i} className="flex items-center gap-3 p-2 rounded-lg hover:bg-dark-lighter transition cursor-pointer group">
            <span className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
              i === 0 ? 'bg-neon-pink text-white' :
              i === 1 ? 'bg-neon-orange text-white' :
              i === 2 ? 'bg-neon-yellow text-white' :
              'bg-gray-700 text-gray-400'
            }`}>
              {i + 1}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-gray-400 group-hover:text-neon-cyan transition truncate">
                #{topic.name}
              </p>
              <p className="text-[10px] text-gray-600">{topic.count} 讨论</p>
            </div>
            <span className={`text-[10px] ${topic.trend > 0 ? 'text-neon-cyan' : 'text-gray-600'}`}>
              {topic.trend > 0 ? '+' + topic.trend + '%' : topic.trend + '%'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function ContributionRanking({ users }) {
  return (
    <div className="card-neon p-5">
      <div className="flex items-center gap-2 mb-4">
        <Trophy size={18} className="text-neon-yellow" />
        <h3 className="font-black text-sm neon-text-yellow">整活大师榜</h3>
      </div>
      <div className="space-y-3">
        {users.slice(0, 5).map((user, i) => (
          <Link key={user.id} to={`/user/${user.id}`} className="flex items-center gap-3 p-2 rounded-lg hover:bg-dark-lighter transition group">
            <span className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
              i === 0 ? 'bg-gradient-to-br from-yellow-400 to-orange-500 text-white shadow-[0_0_10px_#ffbe0b55]' :
              i === 1 ? 'bg-gradient-to-br from-gray-300 to-gray-400 text-gray-800' :
              i === 2 ? 'bg-gradient-to-br from-orange-400 to-orange-600 text-white' :
              'bg-gray-700 text-gray-400'
            }`}>
              {i + 1}
            </span>
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl flex-shrink-0 transition-transform group-hover:scale-110 ${
              i === 0 ? 'bg-gradient-to-br from-yellow-400 to-orange-500' :
              'bg-gradient-to-br from-neon-purple to-neon-pink'
            }`}>
              {user.avatar}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-gray-200 truncate group-hover:text-neon-cyan transition">{user.username}</p>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-neon-purple">{user.level}</span>
                <span className="text-[10px] text-gray-600">|</span>
                <span className="text-[10px] text-gray-500">{user.answerCount} 回答</span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold text-neon-yellow">{user.reputation.toLocaleString()}</p>
              <p className="text-[10px] text-gray-600">声望</p>
            </div>
            {i === 0 && <span className="text-lg animate-bounce">👑</span>}
          </Link>
        ))}
      </div>
      {users.length === 0 && (
        <p className="text-xs text-gray-600 text-center py-4">暂无排行数据</p>
      )}
    </div>
  )
}

const MoyuCard = () => {
  const [moyu, setMoyu] = useState(() => pickRandom(MOYU_QUOTES))
  return (
    <div className="card-neon p-5 relative overflow-hidden group cursor-pointer hover-glow-cyan" onClick={() => setMoyu(pickRandom(MOYU_QUOTES))}>
      <div className="absolute top-0 right-0 w-24 h-24 opacity-10 pointer-events-none text-8xl">🐟</div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-black text-sm neon-text-cyan flex items-center gap-2">
          <Sparkles size={14} />今日摸鱼语录
        </h3>
        <button onClick={(e) => { e.stopPropagation(); setMoyu(pickRandom(MOYU_QUOTES)) }} className="text-xs text-gray-500 hover:text-neon-cyan transition flex items-center gap-1">
          <RefreshCw size={11} /> 换一条
        </button>
      </div>
      <p className="text-sm text-gray-300 leading-relaxed italic">"{moyu}"</p>
      <div className="mt-3 text-[10px] text-gray-600">点击卡片即可换一条</div>
    </div>
  )
}

const LeaveCard = () => {
  const [leave, setLeave] = useState(() => pickRandom(LEAVE_TEMPLATES))
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    copyToClipboard(leave.content).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }
  return (
    <div className="card-neon p-5 border border-neon-orange/30 hover-glow-orange">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-black text-sm text-orange-400 flex items-center gap-2">
          🎯 请假理由生成器
        </h3>
        <button onClick={() => setLeave(pickRandom(LEAVE_TEMPLATES))} className="text-xs text-gray-500 hover:text-orange-400 transition flex items-center gap-1">
          <Dice1 size={11} /> 换一个
        </button>
      </div>
      <div className="text-xs font-bold text-orange-300 mb-2">{leave.title}</div>
      <p className="text-sm text-gray-400 leading-relaxed mb-3">{leave.content}</p>
      <button onClick={handleCopy} className="w-full py-2 rounded-xl bg-orange-500/10 border border-orange-500/30 text-orange-400 text-xs font-bold hover:bg-orange-500/20 transition">
        {copied ? '已复制！快去发消息' : '一键复制（别乱用哦）'}
      </button>
    </div>
  )
}

const VersaillesCard = () => {
  const [v, setV] = useState(() => pickRandom(VERSAILLES_TEMPLATES))
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    copyToClipboard(v.content).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }
  return (
    <div className="card-neon p-5 border border-neon-yellow/30 hover-glow-yellow">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-black text-sm neon-text-yellow flex items-center gap-2">
          <Brain size={14} />凡尔赛朋友圈模板
        </h3>
        <button onClick={() => setV(pickRandom(VERSAILLES_TEMPLATES))} className="text-xs text-gray-500 hover:text-neon-yellow transition flex items-center gap-1">
          <Dice1 size={11} /> 换一条
        </button>
      </div>
      <div className="text-xs font-bold text-yellow-300 mb-2">{v.title}</div>
      <p className="text-sm text-gray-400 leading-relaxed mb-3">{v.content}</p>
      <button onClick={handleCopy} className="w-full py-2 rounded-xl bg-neon-yellow/10 border border-neon-yellow/30 text-neon-yellow text-xs font-bold hover:bg-neon-yellow/20 transition">
        {copied ? '已复制！快去装X' : '一键复制（低调使用）'}
      </button>
    </div>
  )
}

const DiceChallenge = () => {
  const [num, setNum] = useState(null)
  const [challenge, setChallenge] = useState(() => pickRandom(DICE_CHALLENGES))
  const [rolling, setRolling] = useState(false)
  const roll = () => {
    setRolling(true)
    setTimeout(() => {
      const n = Math.floor(Math.random() * 12) + 1
      setNum(n)
      setChallenge(DICE_CHALLENGES[n % DICE_CHALLENGES.length])
      setRolling(false)
    }, 800)
  }
  return (
    <div className="card-neon p-5 border border-neon-purple/30 hover-glow-purple">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-black text-sm neon-text-purple flex items-center gap-2">
          <Dice1 size={14} />整蛊骰子挑战
        </h3>
      </div>
      <div className="flex items-center justify-center gap-4 mb-4">
        <button onClick={roll} disabled={rolling} className={`relative w-20 h-20 rounded-2xl border-2 flex items-center justify-center text-3xl font-black transition-all ${rolling ? 'animate-spin-fast border-neon-cyan bg-neon-cyan/10' : 'bg-dark-lighter border-neon-purple/50 hover:border-neon-pink hover:bg-neon-pink/10 cursor-pointer'} ${num ? 'shadow-[0_0_20px_#9b5de555]' : ''}`}>
          {rolling ? '?' : num || '🎲'}
        </button>
        <div className="text-xs text-gray-500">{num ? '摇出 ' + num + ' 点！' : '点击摇骰子'}</div>
      </div>
      {num && (
        <div className="text-sm text-gray-300 text-center bg-dark-lighter rounded-xl p-3 mb-3 border border-neon-purple/20">
          <div className="text-xs text-neon-pink font-bold mb-1">🎯 挑战任务</div>
          {challenge}
        </div>
      )}
      <button onClick={roll} disabled={rolling} className="w-full py-2 rounded-xl bg-neon-purple/10 border border-neon-purple/30 text-neon-purple text-xs font-bold hover:bg-neon-purple/20 transition">
        {rolling ? '🎲 摇啊摇...' : '🎲 摇骰子'}
      </button>
    </div>
  )
}

const ToxicCard = () => {
  const [toxic, setToxic] = useState(() => pickRandom(TOXIC_QUOTES))
  return (
    <div className="card-neon p-5 border border-neon-pink/30 hover-glow-pink">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-black text-sm neon-text-pink flex items-center gap-2">
          <Brain size={14} />毒鸡汤
        </h3>
        <button onClick={() => setToxic(pickRandom(TOXIC_QUOTES))} className="text-xs text-gray-500 hover:text-neon-pink transition flex items-center gap-1">
          <RefreshCw size={11} /> 换一碗
        </button>
      </div>
      <p className="text-sm text-gray-400 leading-relaxed italic border-l-2 border-neon-pink/50 pl-3">"{toxic}"</p>
      <div className="mt-3 text-[10px] text-gray-600 text-right">—— 来自宇宙的真相</div>
    </div>
  )
}

const LuckTest = () => {
  const [score, setScore] = useState(0)
  const [step, setStep] = useState(0)
  const [result, setResult] = useState(null)
  const answer = (s) => {
    const newScore = score + s
    if (step + 1 >= LUCK_TEST_QUESTIONS.length) setResult(getLuckResult(newScore))
    else { setScore(newScore); setStep(step + 1) }
  }
  const reset = () => { setScore(0); setStep(0); setResult(null) }
  return (
    <div className="card-neon p-5 border border-neon-cyan/30 hover-glow-cyan">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-black text-sm neon-text-cyan flex items-center gap-2">
          <Sparkles size={14} />今日运气测试
        </h3>
        {(result || step > 0) && (
          <button onClick={reset} className="text-xs text-gray-500 hover:text-neon-cyan transition flex items-center gap-1">
            <RefreshCw size={11} /> 重测
          </button>
        )}
      </div>
      {result ? (
        <div className="text-center py-2">
          <div className="text-5xl mb-2 animate-bounce-subtle">{result.emoji}</div>
          <div className={`text-xl font-black ${result.color} mb-1`}>{result.level}</div>
          <p className="text-xs text-gray-400">{result.desc}</p>
        </div>
      ) : (
        <div>
          <div className="text-xs text-gray-500 mb-3">问题 {step + 1}/{LUCK_TEST_QUESTIONS.length}</div>
          <p className="text-sm text-gray-300 font-medium mb-3">{LUCK_TEST_QUESTIONS[step].q}</p>
          <div className="space-y-2">
            {LUCK_TEST_QUESTIONS[step].a.map((opt, i) => (
              <button key={i} onClick={() => answer(opt.s)} className="w-full text-left px-3 py-2 rounded-xl bg-dark-lighter border border-gray-800 text-sm text-gray-300 hover:border-neon-cyan/50 hover:text-neon-cyan transition">
                {opt.t}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const QuestionCard = ({ q, idx, searchQ }) => {
  const catConfig = getCategoryConfig(q.categorySlug)
  return (
    <div className="card-neon p-5 md:p-6 cursor-pointer group hover:border-neon-pink/60 hover:-translate-y-1 transition-all" onClick={() => window.location.href = `/question/${q.id}`}>
      <div className="flex items-start gap-4">
        <div className="flex flex-col items-center gap-1 text-center min-w-12 flex-shrink-0">
          <div className="w-12 h-12 rounded-2xl bg-dark-lighter border border-neon-purple/20 flex items-center justify-center">
            <span className="text-2xl">{q.user?.avatar || USER_AVATARS[idx % USER_AVATARS.length]}</span>
          </div>
          <span className="text-[10px] text-gray-500 font-medium max-w-12 truncate">
            {q.user?.username || '匿名整活人'}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            {q.categoryName && (
              <span className={`text-[10px] px-2 py-0.5 rounded-md border font-bold uppercase ${catConfig.tagClass}`}>
                {q.categoryName}
              </span>
            )}
            {q.tags?.slice(0, 2).map((t, i) => (
              <span key={i} className="text-[10px] text-gray-500">#{t}</span>
            ))}
            {idx < 3 && (
              <span className="text-[10px] text-neon-pink font-bold ml-1">{FUNNY_EMOJIS[idx % FUNNY_EMOJIS.length]} 热帖</span>
            )}
          </div>
          <h3 className="font-black text-base md:text-lg text-gray-200 group-hover:text-neon-pink transition mb-2 leading-snug">
            <Highlight text={q.title} keyword={searchQ} />
          </h3>
          {q.content && (
            <p className="text-sm text-gray-500 leading-relaxed line-clamp-2 mb-3">
              {String(q.content).slice(0, 120).replace(/[#*`>_\-\n]/g, '')}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
            <span className="flex items-center gap-1 text-neon-orange"><Eye size={13} />{q.viewCount || 0}</span>
            <span className="flex items-center gap-1 text-neon-pink"><ThumbsUp size={13} />{q.upvoteCount || 0}</span>
            <span className="hidden sm:inline text-gray-600 italic text-[11px] opacity-70">
              {FUNNY_ANSWERS[(idx) % FUNNY_ANSWERS.length]}
            </span>
            <span className="ml-auto flex items-center gap-1"><Clock size={11} />{q.timeAgo || ''}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

const Home = () => {
  const [searchParams] = useSearchParams()
  const searchQ = searchParams.get('q')
  const [questions, setQuestions] = useState([])
  const [categories, setCategories] = useState([])
  const [hotQuestions, setHotQuestions] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [banner, setBanner] = useState(() => pickRandom(BANNER_QUOTES))
  const [bannerRotating, setBannerRotating] = useState(false)
  const [heroEmoji, setHeroEmoji] = useState(() => pickRandom(USER_AVATARS))
  const [clickCount, setClickCount] = useState(0)
  const [highContrast, setHighContrast] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEYS.CONTRAST_MODE) === 'high' } catch { return false }
  })
  const [dailyQuestion, setDailyQuestion] = useState(null)
  const [hotTopics, setHotTopics] = useState([])
  const [topUsers, setTopUsers] = useState([])

  useEffect(() => {
    setBanner(pickRandom(BANNER_QUOTES))
  }, [])

  useEffect(() => { fetchAll() }, [searchQ])

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [qRes, catRes, hotRes, statsRes, dailyRes, tagsRes, leaderboardRes] = await Promise.all([
        api.getQuestions(searchQ ? { q: searchQ } : { sort: 'hot', limit: 30 }),
        api.getCategories(),
        api.getHotQuestions(),
        api.getStats(),
        api.getDailyQuestion(),
        api.getHotTags(),
        api.getLeaderboard()
      ])
      if (qRes?.success) setQuestions(qRes.data || [])
      if (catRes?.success) setCategories(catRes.data || [])
      if (hotRes?.success) setHotQuestions(hotRes.data || [])
      if (statsRes?.success) setStats(statsRes.data)
      if (dailyRes?.success) setDailyQuestion(dailyRes.data)
      if (tagsRes?.success) setHotTopics(tagsRes.data || [])
      if (leaderboardRes?.success) setTopUsers(leaderboardRes.data || [])
    } catch (e) { console.error('首页加载失败:', e) }
    finally { setLoading(false) }
  }

  const rotateBanner = () => {
    setBannerRotating(true)
    setTimeout(() => {
      let next = banner
      while (next === banner) next = pickRandom(BANNER_QUOTES)
      setBanner(next)
      setBannerRotating(false)
    }, 300)
  }

  const clickHero = () => {
    setHeroEmoji(pickRandom([...USER_AVATARS, '🎪', '🎨', '🎯', '🎲', '🎰']))
    setClickCount(c => c + 1)
  }

  const toggleContrast = () => {
    const next = !highContrast
    setHighContrast(next)
    try { localStorage.setItem(STORAGE_KEYS.CONTRAST_MODE, next ? 'high' : '') } catch {}
  }

  if (loading) return <HomeSkeleton />

  return (
    <div className={`max-w-6xl mx-auto px-4 py-8 ${highContrast ? 'high-contrast' : ''}`}>
      <div className="mb-6 flex gap-3 items-stretch">
        <div className="flex-1 rounded-2xl border border-neon-yellow/20 overflow-hidden flex items-center" style={{ background: 'linear-gradient(90deg, #2a1a0a, #1a1a2e)' }}>
          <button onClick={rotateBanner} className="w-full px-5 py-3 flex items-center gap-3 hover:bg-neon-yellow/5 transition text-left">
            <span className="text-xl animate-bounce-subtle flex-shrink-0">🎪</span>
            <span className={`text-sm font-bold flex-1 ${bannerRotating ? 'animate-pulse' : ''} text-neon-yellow`}>
              {banner}
            </span>
            <span className="text-xs text-gray-600 flex-shrink-0">点击换一条 →</span>
          </button>
        </div>
        <button onClick={toggleContrast} className={`px-3 rounded-2xl border text-xs font-bold whitespace-nowrap flex items-center justify-center transition-all ${highContrast ? 'bg-white text-black border-white' : 'bg-dark-lighter border-gray-700 text-gray-400 hover:border-neon-cyan hover:text-neon-cyan'}`} title="高对比度模式" aria-label="切换高对比度模式">
          ◐ 对比
        </button>
      </div>

      <div className="relative rounded-3xl overflow-hidden mb-10 px-6 py-10 md:py-14 text-center cursor-pointer select-none hero-glow" onClick={clickHero}>
        <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 30% 50%, #ff2d7822, transparent 50%), radial-gradient(circle at 70% 50%, #00f5d422, transparent 50%)' }} />
        <div className="relative">
          <div className="text-6xl md:text-7xl mb-4 inline-block transition-all duration-300" style={{ transform: clickCount > 0 ? 'rotate(' + clickCount * 15 + 'deg) scale(' + (1 + clickCount * 0.02) + ')' : 'none' }}>
            {heroEmoji}
          </div>
          <h1 className="text-3xl md:text-5xl font-black mb-3" style={{ fontFamily: '"ZCOOL KuaiLe", cursive' }}>
            <span className="neon-text-pink">整活</span>
            <span className="neon-text-cyan">研究院</span>
          </h1>
          <p className="text-gray-400 text-sm md:text-base max-w-lg mx-auto leading-relaxed">
            这里的问题全是沙雕，回答全是哲学 · 开心最重要
          </p>
          <div className="flex flex-wrap justify-center gap-3 md:gap-6 mt-5 text-xs">
            <span className="px-3 py-1.5 rounded-full bg-neon-pink/10 text-neon-pink border border-neon-pink/30">
              🧠 {stats?.questions || questions.length || 0}+ 沙雕问题
            </span>
            <span className="px-3 py-1.5 rounded-full bg-neon-cyan/10 text-neon-cyan border border-neon-cyan/30">
              💬 {categories.length} 个整活分类
            </span>
            <span className="px-3 py-1.5 rounded-full bg-neon-yellow/10 text-neon-yellow border border-neon-yellow/30">
              😂 {stats?.answers || 0} 条神回复
            </span>
          </div>
          {clickCount > 0 && (
            <div className="text-xs text-gray-600 mt-4 animate-pulse">
              你点了 {clickCount} 次 {pickRandom(['哈哈哈哈哈', '笑死', '整活大师！', '停不下来了', '再点我就转起来了'])}
            </div>
          )}
        </div>
      </div>

      {searchQ && (
        <div className="mb-6 px-5 py-4 rounded-2xl border border-neon-purple/30 flex items-center gap-3" style={{ background: '#16162a' }}>
          <Search size={18} className="neon-text-cyan" />
          <span className="text-sm text-gray-300">
            搜索 "<b className="neon-text-yellow">{searchQ}</b>"
            {questions.length > 0 ? '，找到 ' + questions.length + ' 条整活 🎉' : '，没找到任何整活，换个词试试~'}
          </span>
          <Link to="/" className="ml-auto text-xs text-gray-500 hover:text-neon-pink transition">
            <X size={14} className="inline" /> 清除
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8">
        <div>
          <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-5 -mx-1 px-1">
            {categories.map(cat => (
              <Link key={cat.slug} to={`/?category=${cat.slug}`} className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap border ${getCategoryConfig(cat.slug).tagClass} border-opacity-50 flex-shrink-0 transition hover:scale-105`}>
                <span>{getCategoryConfig(cat.slug).icon}</span>{cat.name}
                <span className="opacity-60 text-[10px]">({cat.questionCount})</span>
              </Link>
            ))}
          </div>

          <div className="space-y-4">
            {questions.length === 0 ? (
              <div className="card-neon p-12 text-center">
                <div className="text-5xl mb-3">🤷</div>
                <p className="text-gray-400 font-bold">这个问题还没人整活过</p>
                <p className="text-xs text-gray-600 mt-1 mb-4">你是第一个整活的人吗？</p>
                <Link to="/ask" className="neon-btn-pink inline-flex items-center gap-1.5 text-sm">🎭 去整活</Link>
              </div>
            ) : questions.map((q, idx) => (
              <QuestionCard key={q.id || idx} q={q} idx={idx} searchQ={searchQ} />
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <DailyQuestionCard question={dailyQuestion} />
          <HotTopicsRanking topics={hotTopics} />
          <ContributionRanking users={topUsers} />
          <MoyuCard />
          <LeaveCard />
          <VersaillesCard />
          <DiceChallenge />
          <ToxicCard />
          <LuckTest />

          <div className="card-neon p-5">
            <div className="flex items-center gap-2 mb-4">
              <Flame size={18} className="neon-text-orange" />
              <h3 className="font-black text-sm neon-text-orange">热门整活</h3>
            </div>
            <div className="space-y-2">
              {hotQuestions.slice(0, 5).map((q, i) => (
                <Link key={q.id} to={`/question/${q.id}`} className="flex items-start gap-2.5 group block py-2 border-b border-gray-800/50 last:border-0 hover:bg-dark-lighter/50 rounded-lg -mx-2 px-2 transition">
                  <span className={`flex-shrink-0 w-5 text-xs font-black ${i === 0 ? 'text-neon-pink' : i === 1 ? 'text-neon-orange' : i === 2 ? 'neon-text-yellow' : 'text-gray-600'}`}>
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-xs text-gray-400 leading-relaxed group-hover:text-neon-cyan transition line-clamp-2 font-medium">
                      {q.title}
                    </p>
                    <span className="text-[10px] text-neon-pink mt-1 flex items-center gap-1">
                      <ThumbsUp size={10} />{q.upvoteCount || 0}
                    </span>
                  </div>
                </Link>
              ))}
              {hotQuestions.length === 0 && (
                <p className="text-xs text-gray-600 text-center py-4">暂无热门整活</p>
              )}
            </div>
          </div>

          <div className="card-neon p-5">
            <h3 className="font-black text-sm neon-text-purple mb-4 flex items-center gap-2">🏷️ 整活分类</h3>
            <div className="space-y-1">
              {categories.map(cat => (
                <Link key={cat.slug} to={`/?category=${cat.slug}`} className="flex items-center justify-between p-2.5 rounded-xl hover:bg-dark transition group">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{getCategoryConfig(cat.slug).icon}</span>
                    <span className="text-sm text-gray-400 group-hover:text-gray-200 font-medium">{cat.name}</span>
                  </div>
                  <span className="text-[10px] text-gray-600 group-hover:text-neon-cyan">{cat.questionCount} 条</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl p-4 border border-neon-pink/20 text-center" style={{ background: 'linear-gradient(135deg, #1a0a1a, #2a0a2e)' }}>
            <div className="text-lg mb-1">🎭</div>
            <div className="text-xs font-bold text-neon-pink mb-2">整活公约</div>
            <div className="text-[11px] text-gray-500 leading-relaxed space-y-1">
              <div>🧠 沙雕要有度，整活要有品</div>
              <div>😂 你不开心，就是我们的问题</div>
              <div>🚫 禁止广告推广和人身攻击</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Home