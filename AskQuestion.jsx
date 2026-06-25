import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Send, Lightbulb, AlertCircle, X, Hash } from 'lucide-react'
import { api, authStore } from '../utils/api.js'
import AIHelperPanel from '../components/AIHelperPanel'
import { moderation } from '../utils/moderation'
import { validateTitle, validateContent } from '../utils/validator.js'

const TIPS = [
  "问题越沙雕，答案越精彩",
  "标题党更容易获得关注哦",
  "配上图片回答更容易上热门",
  "匿名发布更刺激！",
  "好的问题是成功的一半"
]

export default function AskQuestion() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [categorySlug, setCategorySlug] = useState('')
  const [tags, setTags] = useState([])
  const [customTag, setCustomTag] = useState('')
  const [categories, setCategories] = useState([])
  const [tipIdx, setTipIdx] = useState(Math.floor(Math.random() * TIPS.length))
  const [submitting, setSubmitting] = useState(false)
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' })

  const showToast = (message, type = 'info') => {
    setToast({ show: true, message, type })
    setTimeout(() => setToast({ show: false, message: '', type: 'info' }), 2500)
  }

  const toastColors = {
    success: 'bg-green-500/20 border-green-500/50 text-green-400',
    error: 'bg-red-500/20 border-red-500/50 text-red-400',
    warning: 'bg-yellow-500/20 border-yellow-500/50 text-yellow-400',
    info: 'bg-neon-cyan/20 border-neon-cyan/50 text-neon-cyan'
  }

  useEffect(() => {
    api.getCategories().then(r => {
      if (r?.success) setCategories(r.data || [])
    }).catch(() => {})
  }, [])

  const handleTagAdd = (tag) => {
    if (!tags.includes(tag) && tags.length < 5) {
      setTags([...tags, tag])
    }
  }

  const handleRemoveTag = (tag) => {
    setTags(tags.filter(t => t !== tag))
  }

  const handleCustomTagAdd = () => {
    if (customTag.trim() && !tags.includes(customTag.trim()) && tags.length < 5) {
      setTags([...tags, customTag.trim()])
      setCustomTag('')
    }
  }

  const handleCategoryChange = (cat) => {
    setCategorySlug(cat)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // 1. 前端验证标题
    const titleValidation = validateTitle(title)
    if (!titleValidation.valid) {
      showToast(titleValidation.message, 'warning')
      return
    }

    // 2. 前端验证内容
    const contentValidation = validateContent(content)
    if (!contentValidation.valid) {
      showToast(contentValidation.message, 'warning')
      return
    }

    // 3. 敏感词检测
    const titleCheck = moderation.checkContent(title)
    const contentCheck = moderation.checkContent(content)

    if (!titleCheck.isValid) {
      showToast('标题包含违规内容，请修改', 'error')
      return
    }
    if (!contentCheck.isValid) {
      showToast('内容包含违规内容，请修改', 'error')
      return
    }

    // 4. 登录验证
    if (!authStore.getToken()) {
      showToast('登录后才能发布问题哦 😂', 'warning')
      return
    }

    setSubmitting(true)
    try {
      const r = await api.createQuestion({
        title: title.trim(),
        content: content.trim(),
        categorySlug: categorySlug || undefined,
        tags
      })
      if (r?.success) {
        showToast('发布成功！🎉', 'success')
        setTimeout(() => navigate(`/question/${r.data.id}`), 800)
      } else {
        showToast(r?.message || '发布失败，请重试', 'error')
      }
    } catch (e) {
      console.error('发布问题错误:', e)
      showToast('网络错误，请检查网络后重试', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 relative">
      {/* Toast 消息提示 */}
      {toast.show && (
        <div className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-xl border backdrop-blur-lg shadow-xl animate-bounce-in ${toastColors[toast.type] || toastColors.info}`}>
          {toast.message}
        </div>
      )}

      <Link to="/" className="inline-flex items-center gap-2 text-gray-400 hover:text-neon-cyan transition-colors mb-6">
        <ArrowLeft size={20} /> 返回首页
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        <div className="card-neon p-6">
          <h1 className="text-2xl font-black text-gray-200 mb-1">发布你的整活</h1>
          <p className="text-gray-500 mb-6">提出一个搞笑问题，让大家一起欢乐！</p>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                问题标题 <span className="text-neon-pink">*</span>
              </label>
              <input type="text" value={title} onChange={e => setTitle(e.target.value)}
                placeholder="例如：如何在开会时假装认真工作？"
                className="input-cyber w-full" maxLength={100} />
              <p className="text-xs text-gray-500 mt-1 text-right">{title.length}/100</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">选择分类</label>
              <div className="flex flex-wrap gap-2">
                {categories.map(cat => (
                  <button key={cat.slug} type="button" onClick={() => setCategorySlug(cat.slug)}
                    className={`px-4 py-2 rounded-full text-sm transition-all ${
                      categorySlug === cat.slug ? 'bg-neon-purple text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'
                    }`}>
                    {cat.icon} {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">添加标签</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {tags.map(tag => (
                  <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-neon-yellow/10 text-neon-yellow text-sm border border-neon-yellow/30">
                    <Hash size={12} />
                    {tag}
                    <button type="button" onClick={() => handleRemoveTag(tag)} className="hover:text-neon-pink transition">
                      <X size={14} />
                    </button>
                  </span>
                ))}
                {tags.length < 5 && (
                  <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-dark-lighter border border-dashed border-gray-700">
                    <Hash size={12} className="text-gray-500" />
                    <input
                      type="text"
                      value={customTag}
                      onChange={e => setCustomTag(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleCustomTagAdd())}
                      placeholder="添加标签"
                      className="bg-transparent text-sm text-gray-400 w-24 focus:outline-none"
                      maxLength={20}
                    />
                    <button type="button" onClick={handleCustomTagAdd} className="text-xs text-neon-cyan hover:text-neon-pink transition">
                      +
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                问题详情 <span className="text-neon-pink">*</span>
              </label>
              <textarea value={content} onChange={e => setContent(e.target.value)}
                placeholder="详细描述你的问题，越搞笑越好..."
                className="input-cyber w-full h-48 resize-none" />
            </div>

            <div className="bg-gradient-to-r from-neon-purple/10 to-neon-cyan/10 rounded-lg p-4 border border-neon-purple/30">
              <div className="flex items-start gap-3">
                <Lightbulb className="text-neon-yellow flex-shrink-0 mt-0.5" size={20} />
                <p className="text-sm text-gray-300">
                  <span className="text-neon-yellow font-medium">小贴士：</span>
                  {TIPS[tipIdx]}
                  <button type="button" onClick={() => setTipIdx(i => (i + 1) % TIPS.length)}
                    className="ml-2 text-xs text-neon-cyan hover:underline">换一条</button>
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-gray-800">
              <div className="flex items-center gap-2 text-gray-500 text-sm">
                <AlertCircle size={16} />
                <span>发布即表示遵守社区规范</span>
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => navigate('/')}
                  className="px-6 py-2 rounded-lg bg-white/5 text-gray-400 hover:bg-white/10 transition-all">
                  取消
                </button>
                <button type="submit" disabled={submitting} className="btn-neon-pink flex items-center gap-2">
                  <Send size={18} />{submitting ? '发布中...' : '发布整活'}
                </button>
              </div>
            </div>
          </form>
        </div>

        <div className="lg:sticky lg:top-6 h-fit">
          <AIHelperPanel
            questionText={title + ' ' + content}
            onCategoryChange={handleCategoryChange}
            onTagsChange={handleTagAdd}
          />
        </div>
      </div>
    </div>
  )
}