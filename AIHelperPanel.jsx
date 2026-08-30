import { useState, useEffect } from 'react'
import { Bot, Lightbulb, Tag, Sparkles, RefreshCw } from 'lucide-react'
import { aiHelper } from './aiHelper'
import { moderation } from './moderation'

function ContentCheckBadge({ check }) {
  const getStyle = () => {
    if (check.level === 'safe') return 'bg-green-500/10 border border-green-500/30'
    if (check.level === 'warning') return 'bg-yellow-500/10 border border-yellow-500/30'
    return 'bg-red-500/10 border border-red-500/30'
  }
  const getTextColor = () => {
    if (check.level === 'safe') return 'text-green-400'
    if (check.level === 'warning') return 'text-yellow-400'
    return 'text-red-400'
  }
  const getTitle = () => {
    if (check.level === 'safe') return '内容安全'
    if (check.level === 'warning') return '内容警告'
    return '内容违规'
  }
  const getDesc = () => {
    if (check.level === 'safe') return '✓ 本地词表未命中；仍可能需要人工复核'
    if (check.level === 'warning') return '⚠️ 检测到敏感词，请修改'
    return '✗ 内容包含违规内容，请修改'
  }
  return (
    <div className={`p-3 rounded-xl ${getStyle()}`}>
      <div className="flex items-center gap-2 text-xs font-bold mb-1">
        <Sparkles size={12} />
        <span className={getTextColor()}>{getTitle()}</span>
      </div>
      <p className="text-xs text-gray-400">{getDesc()}</p>
    </div>
  )
}

export default function AIHelperPanel({ questionText, onCategoryChange, onTagsChange }) {
  const [suggestions, setSuggestions] = useState([])
  const [autoCategory, setAutoCategory] = useState(null)
  const [suggestedTags, setSuggestedTags] = useState([])
  const [summary, setSummary] = useState('')
  const [contentCheck, setContentCheck] = useState(null)
  const [expanded, setExpanded] = useState(true)

  useEffect(() => {
    if (questionText) {
      setSuggestions(aiHelper.generateSuggestions(questionText))
      setAutoCategory(aiHelper.autoClassify(questionText))
      setSuggestedTags(aiHelper.suggestTags(questionText))
      setSummary(aiHelper.summarizeContent(questionText))
      setContentCheck(moderation.checkContent(questionText))
    } else {
      setSuggestions([])
      setAutoCategory(null)
      setSuggestedTags([])
      setSummary('')
      setContentCheck(null)
    }
  }, [questionText])

  const handleRefresh = () => {
    if (questionText) {
      setSuggestions(aiHelper.generateSuggestions(questionText))
      setSuggestedTags(aiHelper.suggestTags(questionText))
    }
  }

  const handleTagAdd = (tag) => {
    onTagsChange && onTagsChange(tag)
  }

  const handleCategorySelect = () => {
    onCategoryChange && onCategoryChange(autoCategory.category)
  }

  return (
    <div className="card-neon p-5">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between mb-4"
      >
        <div className="flex items-center gap-2">
          <Bot size={18} className="neon-text-cyan" />
          <h3 className="font-black text-sm neon-text-cyan">规则辅助工具</h3>
        </div>
        <span className="text-xs text-gray-500">{expanded ? '收起' : '展开'}</span>
      </button>

      {expanded && (
        <div className="space-y-4">
          {contentCheck && <ContentCheckBadge check={contentCheck} />}

          {autoCategory && (
            <div className="p-3 rounded-xl bg-dark-lighter border border-neon-purple/30">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-gray-500 flex items-center gap-1">
                  <Lightbulb size={12} /> 关键词分类建议
                </span>
                <span className="text-[10px] text-neon-cyan">命中 {autoCategory.matchedKeywordCount} 个关键词</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold neon-text-purple">{autoCategory.categoryName}</span>
                <button
                  onClick={handleCategorySelect}
                  className="text-xs px-2 py-1 rounded-lg bg-neon-purple/10 text-neon-purple hover:bg-neon-purple/20 transition"
                >
                  使用此分类
                </button>
              </div>
            </div>
          )}

          {suggestedTags.length > 0 && (
            <div className="p-3 rounded-xl bg-dark-lighter border border-neon-yellow/30">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-gray-500 flex items-center gap-1">
                  <Tag size={12} /> 建议标签
                </span>
                <button onClick={handleRefresh} className="text-xs text-gray-500 hover:text-neon-yellow transition">
                  <RefreshCw size={12} />
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {suggestedTags.map((tag, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleTagAdd(tag)}
                    className="text-xs px-2 py-1 rounded-lg bg-neon-yellow/10 text-neon-yellow border border-neon-yellow/30 hover:bg-neon-yellow/20 transition"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {summary && (
            <div className="p-3 rounded-xl bg-dark-lighter border border-neon-cyan/30">
              <div className="text-xs text-gray-500 mb-2">内容摘要</div>
              <p className="text-xs text-gray-400 italic">{summary}</p>
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="p-3 rounded-xl bg-dark-lighter border border-neon-pink/30">
              <div className="text-xs text-gray-500 mb-2">写作建议</div>
              <ul className="space-y-2">
                {suggestions.map((s, idx) => (
                  <li key={idx} className="text-xs text-gray-400 flex items-start gap-2">
                    <span className="text-neon-pink">•</span>
                    {s.text}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
