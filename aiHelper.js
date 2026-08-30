/**
 * ============================================
 * AI助手模块
 * ============================================
 * 包含智能问答建议、自动分类、内容摘要等功能
 */

import { CATEGORIES } from './constants.js'

// V2 第一阶段暂不把规则建议伪装成在线 AI。相关问题由后端提供，
// 此处只保留本地规则助手需要的可解释标签词典。
const ALL_QUESTIONS = []
const TAGS = {
  community: ['提问', '回答', '讨论', '经验'],
  work: ['职场', '工作', '同事', '领导'],
  life: ['生活', '兴趣', '成长', '关系'],
  tech: ['技术', 'AI', '编程', '产品'],
}

export const aiHelper = {
  generateSuggestions: (questionText, limit = 3) => {
    const suggestions = []
    
    const commonQuestions = [
      { text: '你可以补充更多细节，比如具体场景或相关代码', type: 'detail' },
      { text: '建议添加相关标签以便更多人看到', type: 'tag' },
      { text: '检查是否有类似问题已被回答', type: 'search' },
      { text: '可以尝试用更简洁的方式描述问题', type: 'simplify' }
    ]

    if (questionText.length < 10) {
      suggestions.push(commonQuestions.find(s => s.type === 'detail'))
    }

    if (questionText.length > 500) {
      suggestions.push(commonQuestions.find(s => s.type === 'simplify'))
    }

    const randomSuggestions = commonQuestions.filter(s => !suggestions.find(ss => ss.type === s.type))
    while (suggestions.length < limit && randomSuggestions.length > 0) {
      const idx = Math.floor(Math.random() * randomSuggestions.length)
      suggestions.push(randomSuggestions.splice(idx, 1)[0])
    }

    return suggestions
  },

  autoClassify: (text) => {
    const keywords = {
      tech: ['编程', '代码', '前端', '后端', 'React', 'Vue', 'JavaScript', 'Python', '算法', '数据结构', '数据库', 'API', '性能', '优化'],
      ai: ['AI', '人工智能', '机器学习', '深度学习', 'GPT', '模型', '神经网络', 'NLP', '大语言模型', 'Prompt'],
      product: ['产品', '用户', '设计', '体验', '需求', 'PRD', '原型', '增长', '运营'],
      career: ['面试', '简历', '工作', '职场', '晋升', '薪资', '跳槽', '职业'],
      startup: ['创业', '融资', '商业', '团队', '产品市场匹配', '增长黑客'],
      lifestyle: ['生活', '阅读', '健身', '时间管理', '效率', '财务', '旅行']
    }

    let maxScore = 0
    let bestCategory = 'tech'

    for (const [cat, terms] of Object.entries(keywords)) {
      let score = 0
      for (const term of terms) {
        if (text.includes(term)) score += 1
      }
      if (score > maxScore) {
        maxScore = score
        bestCategory = cat
      }
    }

    return {
      category: bestCategory,
      categoryName: CATEGORIES[bestCategory]?.name || '技术开发',
      matchedKeywordCount: maxScore,
      method: 'local-keyword-rules'
    }
  },

  suggestTags: (text, limit = 5) => {
    const allTags = Object.values(TAGS).flat()
    const foundTags = []

    for (const tag of allTags) {
      if (text.includes(tag) && !foundTags.includes(tag)) {
        foundTags.push(tag)
        if (foundTags.length >= limit) break
      }
    }

    if (foundTags.length === 0) {
      foundTags.push(...allTags.slice(0, limit))
    }

    return foundTags.slice(0, limit)
  },

  summarizeContent: (text, maxLength = 100) => {
    if (!text) return ''
    
    let summary = text.replace(/[#*`>_\-\n]/g, ' ').trim()
    
    if (summary.length <= maxLength) return summary
    
    const sentences = summary.split(/[。！？.!?]/)
    const result = []
    let currentLength = 0

    for (const sentence of sentences) {
      const trimmed = sentence.trim()
      if (!trimmed) continue
      if (currentLength + trimmed.length <= maxLength) {
        result.push(trimmed)
        currentLength += trimmed.length + 1
      } else {
        break
      }
    }

    return result.join('。') + '...'
  },

  findRelatedQuestions: (questionId, limit = 5) => {
    const currentQuestion = ALL_QUESTIONS.find(q => q.id === questionId)
    if (!currentQuestion) return []

    return ALL_QUESTIONS
      .filter(q => q.id !== questionId)
      .map(q => {
        let score = 0
        
        if (q.category === currentQuestion.category) score += 10
        
        if (q.tags) {
          for (const tag of q.tags) {
            if (currentQuestion.tags?.includes(tag)) score += 5
          }
        }
        
        const titleMatch = q.title.toLowerCase().includes(currentQuestion.title.toLowerCase())
        if (titleMatch) score += 15
        
        return { ...q, relevanceScore: score }
      })
      .filter(q => q.relevanceScore > 0)
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, limit)
  },

  generateAnswerHint: (question) => {
    const hints = {
      tech: [
        '建议提供代码示例和错误信息',
        '说明使用的技术栈版本',
        '描述预期行为和实际结果'
      ],
      ai: [
        '说明使用的模型和参数',
        '提供输入输出示例',
        '描述遇到的具体问题'
      ],
      product: [
        '描述目标用户和使用场景',
        '说明业务目标和约束条件',
        '分享数据和用户反馈'
      ],
      career: [
        '说明当前阶段和目标',
        '提供背景信息',
        '描述具体挑战'
      ],
      startup: [
        '说明市场和竞争情况',
        '描述团队和资源',
        '分享数据和里程碑'
      ],
      lifestyle: [
        '描述个人情况和目标',
        '说明约束条件',
        '分享已尝试的方法'
      ]
    }

    const categoryHints = hints[question.category] || hints.tech
    return categoryHints[Math.floor(Math.random() * categoryHints.length)]
  },

  dailyQuestion: () => {
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000)
    return ALL_QUESTIONS[dayOfYear % ALL_QUESTIONS.length]
  },

  randomQuestion: (category = null) => {
    let questions = ALL_QUESTIONS
    if (category) {
      questions = questions.filter(q => q.category === category)
    }
    if (questions.length === 0) questions = ALL_QUESTIONS
    return questions[Math.floor(Math.random() * questions.length)]
  }
}

export default aiHelper
