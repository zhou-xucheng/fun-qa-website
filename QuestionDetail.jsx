import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { ThumbsUp, MessageCircle, Share2, Flag, ArrowLeft, Send, Clock, Eye, Bookmark, BookmarkCheck, Sparkles, CheckCircle, Trophy, Filter, MessageSquare, Trash2 } from 'lucide-react'
import { api, authStore } from '../utils/api.js'
import { FUNNY_ANSWERS, getCategoryConfig } from '../utils/constants.js'
import { copyToClipboard, formatNumber } from '../utils/helpers.js'
import { moderation } from '../utils/moderation'
import { validateContent } from '../utils/validator.js'

const SORT_OPTIONS = [
  { value: 'votes', label: '点赞最多', icon: ThumbsUp },
  { value: 'newest', label: '最新发布', icon: Clock },
  { value: 'accepted', label: '最佳答案', icon: Trophy }
]

export default function QuestionDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [q, setQ] = useState(null)
  const [answers, setAnswers] = useState([])
  const [related, setRelated] = useState([])
  const [loading, setLoading] = useState(true)
  const [answer, setAnswer] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [liked, setLiked] = useState(false)
  const [favorited, setFavorited] = useState(false)
  const [upvoteCount, setUpvoteCount] = useState(0)
  const [copied, setCopied] = useState(false)
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' })
  const [answerSubmitted, setAnswerSubmitted] = useState(false)
  const [sortBy, setSortBy] = useState('votes')
  const [comments, setComments] = useState({})
  const [newComment, setNewComment] = useState({})
  const [showBestAnswer, setShowBestAnswer] = useState(true)
  const [showReportModal, setShowReportModal] = useState(null)
  const [reportReason, setReportReason] = useState('')

  const showToast = (message, type = 'info') => {
    setToast({ show: true, message, type })
    setTimeout(() => setToast({ show: false, message: '', type: 'info' }), 2500)
  }

  const user = authStore.getUser()

  // 加载问题详情
  const loadQuestion = async () => {
    if (!id) return
    try {
      const res = await api.getQuestion(id)
      if (res?.success) {
        const data = res.data
        setQ(data)
        setUpvoteCount(data.upvoteCount || 0)
        setLiked(data.isUpvoted || false)
        setFavorited(data.isFavorited || false)
      }
    } catch (e) {
      console.error('加载问题失败:', e)
    }
  }

  // 加载回答
  const loadAnswers = async () => {
    if (!id) return
    try {
      const res = await api.getAnswers(id)
      if (res?.success) {
        let sorted = res.data || []
        sorted = sortAnswers(sorted, sortBy)
        setAnswers(sorted)
        // 加载每个回答的评论
        sorted.forEach(a => {
          loadComments(a.id)
        })
      }
    } catch (e) {
      console.error('加载回答失败:', e)
    }
  }

  // 加载评论
  const loadComments = async (answerId) => {
    try {
      const res = await api.getComments(answerId)
      if (res?.success) {
        setComments(prev => ({ ...prev, [answerId]: res.data || [] }))
      }
    } catch (e) {
      console.error('加载评论失败:', e)
    }
  }

  // 排序回答
  const sortAnswers = (arr, sort) => {
    return [...arr].sort((a, b) => {
      if (sort === 'votes') return (b.upvoteCount || 0) - (a.upvoteCount || 0)
      if (sort === 'newest') return new Date(b.createdAt) - new Date(a.createdAt)
      if (sort === 'accepted') return (b.accepted ? -1 : 1) - (a.accepted ? -1 : 1)
      return 0
    })
  }

  useEffect(() => {
    if (!id) return
    setLoading(true)
    Promise.all([
      loadQuestion(),
      loadAnswers(),
      api.getRelated ? api.getRelated(id).then(r => { if (r?.success) setRelated(r.data?.slice(0, 5) || []) }) : Promise.resolve()
    ]).catch(e => console.error(e)).finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    if (answers.length === 0) return
    setAnswers(prev => sortAnswers(prev, sortBy))
  }, [sortBy])

  // 点赞/取消点赞问题
  const handleUpvote = async () => {
    if (!authStore.getToken()) { 
      showToast('登录后才能点赞 😂', 'warning')
      return 
    }
    try {
      const r = await api.upvoteQuestion(id)
      if (r?.success) { 
        setLiked(r.data.upvoted)
        setUpvoteCount(r.data.count)
        showToast(r.data.upvoted ? '点赞成功 👍' : '已取消点赞', 'success')
      }
    } catch (e) {
      showToast('操作失败，请重试', 'error')
    }
  }

  // 收藏/取消收藏
  const handleFavorite = async () => {
    if (!authStore.getToken()) { 
      showToast('登录后才能收藏哦~', 'warning')
      return 
    }
    try {
      if (favorited) {
        await api.unfavoriteQuestion(id)
        setFavorited(false)
        showToast('已取消收藏', 'success')
      } else {
        await api.favoriteQuestion(id)
        setFavorited(true)
        showToast('收藏成功 ⭐', 'success')
      }
    } catch (e) {
      showToast('操作失败，请重试', 'error')
    }
  }

  // 分享
  const handleShare = () => {
    const url = window.location.href
    if (navigator.share) {
      navigator.share({ title: q?.title, text: '来看看这个整活', url }).catch(() => {})
    } else {
      copyToClipboard(url).then(() => { 
        setCopied(true)
        showToast('链接已复制到剪贴板！', 'success')
        setTimeout(() => setCopied(false), 2000) 
      }).catch(() => {
        showToast('复制失败，请手动复制', 'error')
      })
    }
  }

  // 发布回答
  const handleSubmitAnswer = async (e) => {
    e.preventDefault()

    const contentValidation = validateContent(answer)
    if (!contentValidation.valid) {
      showToast(contentValidation.message, 'warning')
      return
    }

    const check = moderation.checkContent(answer)
    if (!check.isValid) {
      showToast('回答包含违规内容，请修改', 'error')
      return
    }

    if (!authStore.getToken()) {
      showToast('登录后才能回答哦 😂', 'warning')
      return
    }

    setSubmitting(true)
    try {
      const r = await api.createAnswer({ questionId: id, content: answer })
      if (r?.success) {
        const newAnswer = { ...r.data, accepted: false, isUpvoted: false }
        setAnswers(prev => sortAnswers([newAnswer, ...prev], sortBy))
        setComments(prev => ({ ...prev, [r.data.id]: [] }))
        setAnswer('')
        showToast('整活已发布！🎉', 'success')
        setAnswerSubmitted(true)
      } else {
        showToast(r?.message || '发布失败', 'error')
      }
    } catch (e) { 
      console.error('发布回答错误:', e)
      showToast('网络错误，请检查网络后重试', 'error') 
    }
    finally { setSubmitting(false) }
  }

  // 点赞/取消点赞回答
  const handleAnswerUpvote = async (answerId) => {
    if (!authStore.getToken()) { 
      showToast('登录后才能点赞 😂', 'warning')
      return 
    }
    try {
      const r = await api.upvoteAnswer(answerId)
      if (r?.success) {
        setAnswers(prev => prev.map(a => 
          a.id === answerId ? { ...a, upvoteCount: r.data.count, isUpvoted: r.data.upvoted } : a
        ))
        showToast(r.data.upvoted ? '点赞成功 👍' : '已取消点赞', 'success')
      }
    } catch (e) {
      showToast('操作失败，请重试', 'error')
    }
  }

  // 发布评论
  const handleSubmitComment = async (answerId) => {
    const text = newComment[answerId]
    if (!text?.trim()) return
    if (!authStore.getToken()) { 
      showToast('登录后才能评论哦 😂', 'warning')
      return 
    }

    const check = moderation.checkContent(text)
    if (!check.isValid) {
      showToast('评论包含违规内容，请修改', 'error')
      return
    }

    if (text.length > 500) {
      showToast('评论最多500个字符', 'warning')
      return
    }

    try {
      const r = await api.createComment({ answerId, content: text.trim() })
      if (r?.success) {
        setNewComment(prev => ({ ...prev, [answerId]: '' }))
        setComments(prev => ({
          ...prev,
          [answerId]: [r.data, ...(prev[answerId] || [])]
        }))
        showToast('评论发布成功 💬', 'success')
      } else {
        showToast(r?.message || '发布失败', 'error')
      }
    } catch (e) {
      showToast('评论发布失败，请重试', 'error')
    }
  }

  // 删除问题
  const handleDeleteQuestion = async () => {
    if (!authStore.getToken()) return
    if (!confirm('确定要删除这个问题吗？删除后无法恢复。')) return
    
    try {
      const r = await api.deleteQuestion(id)
      if (r?.success) {
        showToast('删除成功', 'success')
        setTimeout(() => navigate('/'), 1000)
      } else {
        showToast(r?.message || '删除失败', 'error')
      }
    } catch (e) {
      showToast('删除失败，请重试', 'error')
    }
  }

  // 删除回答
  const handleDeleteAnswer = async (answerId) => {
    if (!authStore.getToken()) return
    if (!confirm('确定要删除这个回答吗？删除后无法恢复。')) return
    
    try {
      const r = await api.deleteAnswer(answerId)
      if (r?.success) {
        setAnswers(prev => prev.filter(a => a.id !== answerId))
        showToast('删除成功', 'success')
      } else {
        showToast(r?.message || '删除失败', 'error')
      }
    } catch (e) {
      showToast('删除失败，请重试', 'error')
    }
  }

  // 删除评论
  const handleDeleteComment = async (answerId, commentId) => {
    if (!authStore.getToken()) return
    if (!confirm('确定要删除这条评论吗？删除后无法恢复。')) return
    
    try {
      const r = await api.deleteComment(commentId)
      if (r?.success) {
        setComments(prev => ({
          ...prev,
          [answerId]: (prev[answerId] || []).filter(c => c.id !== commentId)
        }))
        showToast('评论删除成功', 'success')
      } else {
        showToast(r?.message || '删除失败', 'error')
      }
    } catch (e) {
      showToast('删除失败，请重试', 'error')
    }
  }

  // 打开举报弹窗
  const openReportModal = (type, targetId) => {
    if (!authStore.getToken()) {
      showToast('登录后才能举报哦', 'warning')
      return
    }
    setShowReportModal({ type, targetId })
    setReportReason('')
  }

  // 提交举报
  const submitReport = async () => {
    if (!showReportModal) return
    if (!reportReason.trim()) {
      showToast('请填写举报原因', 'warning')
      return
    }

    try {
      let r
      if (showReportModal.type === 'question') {
        r = await api.reportQuestion(showReportModal.targetId, reportReason)
      } else {
        r = await api.reportAnswer(showReportModal.targetId, reportReason)
      }
      
      if (r?.success) {
        showToast('举报已提交，我们会尽快处理', 'success')
        setShowReportModal(null)
      } else {
        showToast(r?.message || '举报失败', 'error')
      }
    } catch (e) {
      showToast('举报失败，请重试', 'error')
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-6 w-24 bg-gray-800 rounded" />
          <div className="h-12 bg-gray-800 rounded w-3/4" />
          <div className="h-48 bg-gray-800 rounded" />
        </div>
      </div>
    )
  }

  if (!q) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="text-6xl mb-4">🤷</div>
        <p className="text-gray-400">这个问题不存在或已被删除</p>
        <Link to="/" className="btn-neon-pink mt-4 inline-flex items-center gap-2">← 返回首页</Link>
      </div>
    )
  }

  const bestAnswer = answers.find(a => a.accepted)
  const isQuestionAuthor = user?.id === q.user?.id

  const toastColors = {
    success: 'bg-green-500/20 border-green-500/50 text-green-400',
    error: 'bg-red-500/20 border-red-500/50 text-red-400',
    warning: 'bg-yellow-500/20 border-yellow-500/50 text-yellow-400',
    info: 'bg-neon-cyan/20 border-neon-cyan/50 text-neon-cyan'
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 relative">
      {/* Toast 消息提示 */}
      {toast.show && (
        <div className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-xl border backdrop-blur-lg shadow-xl animate-bounce-in ${toastColors[toast.type] || toastColors.info}`}>
          {toast.message}
        </div>
      )}

      <Link to="/" className="inline-flex items-center gap-2 text-gray-400 hover:text-neon-cyan transition-colors mb-4 text-sm">
        <ArrowLeft size={18} /> 返回首页
      </Link>

      {/* 问题主体 */}
      <article className="card-neon p-6 mb-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 opacity-5 pointer-events-none text-9xl">?</div>

        {q.hot && <span className="badge-hot mb-3 inline-block">🔥 热门</span>}

        {q.categoryName && (
          <Link to={`/?category=${q.categorySlug}`}
            className={`inline-block text-[10px] px-2 py-0.5 rounded-md border font-bold uppercase mb-3 ${getCategoryConfig(q.categorySlug).tagClass}`}>
            {q.categoryName}
          </Link>
        )}

        <h1 className="text-2xl font-black text-gray-200 mb-4 leading-snug">{q.title}</h1>

        <div className="flex items-center gap-3 mb-6 pb-6 border-b border-gray-800">
          <Link to={`/user/${q.user?.id}`}
            className="w-12 h-12 rounded-full bg-gradient-to-br from-neon-pink to-neon-purple flex items-center justify-center text-2xl hover:scale-110 transition-transform">
            {q.user?.avatar || '😂'}
          </Link>
          <div>
            <Link to={`/user/${q.user?.id}`} className="font-medium text-gray-200 hover:text-neon-cyan font-bold">
              {q.user?.username || '匿名整活人'}
            </Link>
            <p className="text-xs text-gray-500">{q.timeAgo || ''}</p>
          </div>
          <div className="ml-auto flex items-center gap-4 text-xs text-gray-500">
            <span className="flex items-center gap-1"><Eye size={14} />{formatNumber(q.viewCount || 0)}</span>
            <span className="flex items-center gap-1"><MessageCircle size={14} />{answers.length}</span>
          </div>
        </div>

        {q.content && (
          <p className="text-gray-300 whitespace-pre-wrap leading-relaxed mb-6 text-[15px]">{q.content}</p>
        )}

        {q.tags?.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {q.tags.map((t, i) => (
              <span key={i} className="px-2 py-1 text-xs rounded-full bg-white/5 text-gray-400">#{t}</span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-gray-800">
          <div className="flex items-center gap-2">
            <button onClick={handleUpvote}
              className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all text-sm font-medium
                ${liked ? 'bg-neon-pink/20 text-neon-pink' : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-neon-pink'}`}
              aria-label={liked ? '取消点赞' : '点赞'}>
              <ThumbsUp size={16} className={liked ? 'fill-current' : ''} />
              <span>{formatNumber(upvoteCount)}</span>
            </button>

            <button onClick={handleFavorite}
              className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all text-sm font-medium
                ${favorited ? 'bg-neon-yellow/20 text-neon-yellow' : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-neon-yellow'}`}
              aria-label={favorited ? '取消收藏' : '收藏'}>
              {favorited ? <BookmarkCheck size={16} className="fill-current" /> : <Bookmark size={16} />}
              <span>{favorited ? '已收藏' : '收藏'}</span>
            </button>

            <button onClick={handleShare}
              className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all text-sm
                ${copied ? 'bg-neon-cyan/20 text-neon-cyan' : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-neon-cyan'}`}>
              <Share2 size={16} />
              <span className="hidden sm:inline">{copied ? '已复制!' : '分享'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isQuestionAuthor && (
              <button onClick={handleDeleteQuestion}
                className="text-gray-600 hover:text-red-400 text-xs transition-colors flex items-center gap-1">
                <Trash2 size={14} /> 删除
              </button>
            )}
            <button onClick={() => openReportModal('question', id)}
              className="text-gray-600 hover:text-gray-400 text-xs transition-colors flex items-center gap-1">
              <Flag size={14} /> 举报
            </button>
          </div>
        </div>
      </article>

      {/* 回答列表 */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-black text-gray-200 flex items-center gap-2">
            <Sparkles className="neon-text-cyan" size={20} />
            {answers.length} 个整活回答
            {answerSubmitted && <span className="text-xs font-normal text-neon-cyan animate-pulse ml-2">刚刚新增了你的回答！</span>}
          </h2>

          <div className="flex items-center gap-2">
            <Filter size={14} className="text-gray-500" />
            <select value={sortBy} onChange={e => setSortBy(e.target.value)}
              className="bg-dark-lighter border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-gray-400 focus:outline-none focus:border-neon-cyan">
              {SORT_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            {bestAnswer && (
              <button onClick={() => setShowBestAnswer(!showBestAnswer)}
                className={`text-xs px-3 py-1 rounded-full transition ${showBestAnswer ? 'bg-neon-yellow/20 text-neon-yellow' : 'bg-white/5 text-gray-500'}`}>
                <Trophy size={12} className="inline mr-1" />
                最佳答案
              </button>
            )}
          </div>
        </div>

        {answers.length === 0 && (
          <div className="card-neon p-8 text-center">
            <div className="text-5xl mb-3">🤔</div>
            <p className="text-gray-400 font-medium">还没有人整活，抢沙发！</p>
            <p className="text-xs text-gray-600 mt-1">你是第一个回答的人吗？</p>
          </div>
        )}

        <div className="space-y-4">
          {(showBestAnswer ? answers : answers.filter(a => !a.accepted)).map((a, idx) => (
            <div key={a.id || idx}
              className={`card-neon p-5 border transition-all ${a.accepted ? 'border-neon-yellow/50 bg-neon-yellow/5' : 'border-gray-800 hover:border-neon-purple/30'}`}>
              {a.accepted && (
                <div className="flex items-center gap-2 mb-4 pb-3 border-b border-neon-yellow/30">
                  <CheckCircle className="text-neon-yellow" size={18} />
                  <span className="text-sm font-bold text-neon-yellow">🏆 最佳答案</span>
                </div>
              )}

              <div className="flex items-start gap-3 mb-4">
                <Link to={`/user/${a.user?.id}`}
                  className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-purple to-neon-cyan flex items-center justify-center text-xl hover:scale-110 transition-transform flex-shrink-0">
                  {a.user?.avatar || '😂'}
                </Link>
                <div className="flex-1 min-w-0">
                  <Link to={`/user/${a.user?.id}`} className="font-medium text-gray-200 hover:text-neon-cyan font-bold text-sm">
                    {a.user?.username || '匿名整活人'}
                  </Link>
                  <p className="text-xs text-gray-500">{a.timeAgo || ''}</p>
                </div>
                {user?.id === a.user?.id && (
                  <button onClick={() => handleDeleteAnswer(a.id)}
                    className="text-gray-600 hover:text-red-400 transition-colors" title="删除回答">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              <p className="text-gray-300 whitespace-pre-wrap leading-relaxed mb-4 text-[14px]">{a.content}</p>

              <div className="flex items-center gap-4 pt-3 border-t border-gray-800">
                <button onClick={() => handleAnswerUpvote(a.id)}
                  className={`flex items-center gap-2 text-sm transition-colors ${a.isUpvoted ? 'text-neon-pink' : 'text-gray-400 hover:text-neon-pink'}`}>
                  <ThumbsUp size={16} className={a.isUpvoted ? 'fill-current' : ''} />
                  <span>{formatNumber(a.upvoteCount || 0)}</span>
                </button>

                <button onClick={() => setNewComment(prev => ({ ...prev, [a.id]: prev[a.id] === undefined ? '' : undefined }))}
                  className={`flex items-center gap-2 transition-colors text-sm ${newComment[a.id] !== undefined ? 'text-neon-cyan' : 'text-gray-400 hover:text-neon-cyan'}`}>
                  <MessageSquare size={16} />
                  <span>{comments[a.id]?.length || 0} 评论</span>
                </button>

                {isQuestionAuthor && !a.accepted && (
                  <button className="text-xs text-neon-yellow hover:text-yellow-300 transition-colors">
                    设为最佳答案
                  </button>
                )}

                <button onClick={() => openReportModal('answer', a.id)}
                  className="ml-auto text-gray-600 hover:text-gray-400 transition-colors" title="举报">
                  <Flag size={14} />
                </button>

                <span className="text-xs text-gray-600 italic">
                  {FUNNY_ANSWERS[(idx) % FUNNY_ANSWERS.length]}
                </span>
              </div>

              {newComment[a.id] !== undefined && (
                <div className="mt-4 p-3 bg-dark-lighter rounded-xl">
                  <textarea
                    value={newComment[a.id] || ''}
                    onChange={e => setNewComment(prev => ({ ...prev, [a.id]: e.target.value }))}
                    placeholder="写下你的评论..."
                    className="input-cyber w-full h-20 resize-none text-sm mb-2"
                    maxLength={500} />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-600">{(newComment[a.id] || '').length}/500</span>
                    <div className="flex gap-2">
                      <button onClick={() => setNewComment(prev => ({ ...prev, [a.id]: undefined }))}
                        className="text-xs text-gray-500 hover:text-gray-300 px-3 py-1">
                        取消
                      </button>
                      <button onClick={() => handleSubmitComment(a.id)}
                        className="text-xs text-neon-cyan hover:text-cyan-300 px-3 py-1 bg-neon-cyan/10 rounded">
                        发表评论
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {comments[a.id]?.length > 0 && (
                <div className="mt-4 space-y-2">
                  {comments[a.id].map((c, cIdx) => (
                    <div key={c.id || cIdx} className="flex items-start gap-2 p-2 bg-dark-lighter rounded-lg">
                      <Link to={`/user/${c.user?.id}`} className="w-6 h-6 rounded-full bg-gradient-to-br from-gray-600 to-gray-700 flex items-center justify-center text-xs flex-shrink-0 hover:scale-110 transition-transform">
                        {c.user?.avatar || '?'}
                      </Link>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Link to={`/user/${c.user?.id}`} className="text-xs font-medium text-gray-300 hover:text-neon-cyan">
                            {c.user?.username || '匿名'}
                          </Link>
                          <span className="text-xs text-gray-600">{c.timeAgo || '刚刚'}</span>
                          {(user?.id === c.user?.id || user?.id === a.user?.id) && (
                            <button onClick={() => handleDeleteComment(a.id, c.id)}
                              className="ml-auto text-gray-600 hover:text-red-400 transition-colors" title={user?.id === a.user?.id && user?.id !== c.user?.id ? '删除评论（回答作者）' : '删除评论'}>
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-gray-400 mt-1 break-words">{c.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 回答输入 */}
      <form onSubmit={handleSubmitAnswer} className="card-neon p-5">
        <h3 className="font-bold text-gray-200 mb-4 flex items-center gap-2">
          <Send size={18} className="neon-text-pink" />
          提交你的整活答案
        </h3>
        <textarea value={answer} onChange={e => setAnswer(e.target.value)}
          placeholder="在这里写下你的神回复... 越沙雕越好！"
          className="input-cyber w-full h-32 resize-none mb-3"
          aria-label="回答内容" />
        <div className="flex justify-between items-center">
          <p className="text-xs text-gray-500">
            <Clock size={12} className="inline mr-1" />
            整活需审核，展示你的幽默感！
          </p>
          <button type="submit" disabled={submitting}
            className="btn-neon-pink flex items-center gap-2 text-sm">
            <Send size={16} />{submitting ? '发布中...' : '发布整活'}
          </button>
        </div>
        {!authStore.getToken() && (
          <p className="text-xs text-neon-yellow mt-2">💡 登录后可发布回答，点击顶部登录按钮</p>
        )}
      </form>

      {/* 相关问题 */}
      {related.length > 0 && (
        <div className="mt-6 card-neon p-5">
          <h3 className="font-bold text-gray-200 mb-4 flex items-center gap-2">
            <Sparkles size={16} className="neon-text-purple" />
            相关整活
          </h3>
          <div className="space-y-2">
            {related.map((rq, i) => (
              <Link key={rq.id || i} to={`/question/${rq.id}`}
                className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition group">
                <span className="text-neon-purple text-xs font-bold w-4">{i + 1}</span>
                <span className="text-sm text-gray-400 group-hover:text-neon-cyan transition line-clamp-1">
                  {rq.title}
                </span>
                <span className="ml-auto text-xs text-gray-600 flex items-center gap-1">
                  <ThumbsUp size={11} className="text-neon-pink" />{formatNumber(rq.upvoteCount || 0)}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 举报弹窗 */}
      {showReportModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowReportModal(null)}>
          <div className="card-neon p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-200 mb-4">举报内容</h3>
            <textarea
              value={reportReason}
              onChange={e => setReportReason(e.target.value)}
              placeholder="请描述举报原因..."
              className="input-cyber w-full h-24 resize-none mb-4"
              maxLength={200} />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowReportModal(null)}
                className="px-4 py-2 text-sm text-gray-400 hover:text-gray-200 transition">
                取消
              </button>
              <button onClick={submitReport}
                className="btn-neon-pink text-sm">
                提交举报
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
