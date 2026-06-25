/**
 * ============================================
 * 内容审核与违禁词检测模块
 * ============================================
 */

const DEFAULT_SENSITIVE_WORDS = [
  // 政治敏感
  '敏感词1', '敏感词2', '敏感词3',
  // 暴力恐怖
  '暴力', '恐怖', '血腥',
  // 色情低俗
  '色情', '低俗', '露骨',
  // 辱骂攻击
  '傻逼', '操你妈', '卧槽', '去死', '垃圾',
  // 广告推广
  '推广', '广告', '刷单', '微信', 'QQ', '联系方式',
  // 其他
  '违法', '犯罪', '诈骗', '赌博', '毒品'
]

let customWords = []

export const moderation = {
  setCustomWords: (words) => { customWords = words },
  addCustomWord: (word) => { if (!customWords.includes(word)) customWords.push(word) },
  removeCustomWord: (word) => { customWords = customWords.filter(w => w !== word) },

  getAllSensitiveWords: () => [...DEFAULT_SENSITIVE_WORDS, ...customWords],

  containsSensitive: (text) => {
    if (!text) return false
    const words = moderation.getAllSensitiveWords()
    for (const word of words) {
      if (text.includes(word)) return true
    }
    return false
  },

  filterText: (text, replacement = '*') => {
    if (!text) return ''
    let result = text
    const words = moderation.getAllSensitiveWords()
    for (const word of words) {
      const regex = new RegExp(word, 'gi')
      result = result.replace(regex, replacement.repeat(word.length))
    }
    return result
  },

  scanText: (text) => {
    const matches = []
    const words = moderation.getAllSensitiveWords()
    for (const word of words) {
      const regex = new RegExp(word, 'gi')
      const found = text.match(regex)
      if (found && found.length > 0) {
        matches.push({ word, count: found.length })
      }
    }
    return matches
  },

  getScore: (text) => {
    const matches = moderation.scanText(text)
    const totalCount = matches.reduce((sum, m) => sum + m.count, 0)
    const uniqueCount = matches.length
    if (uniqueCount === 0) return { score: 0, level: 'safe' }
    if (uniqueCount === 1 && totalCount <= 2) return { score: 25, level: 'warning' }
    if (uniqueCount <= 2 && totalCount <= 5) return { score: 50, level: 'moderate' }
    return { score: 100, level: 'block' }
  },

  checkContent: (text) => {
    const { score, level } = moderation.getScore(text)
    const matches = moderation.scanText(text)
    return {
      isValid: level !== 'block',
      score,
      level,
      matches,
      filteredText: moderation.filterText(text)
    }
  }
}

export default moderation