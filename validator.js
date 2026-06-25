/**
 * ============================================
 * 后端验证模块 - 内容审核与过滤
 * ============================================
 * 用于后端API的内容校验和敏感词过滤
 */

import { ALL_SENSITIVE_WORDS } from './stopwords.js'

// 用户名验证规则
const USERNAME_REGEX = /^[\u4e00-\u9fa5a-zA-Z0-9_]{2,20}$/

// 内容长度限制
const TITLE_MIN = 5
const TITLE_MAX = 100
const CONTENT_MIN = 10
const CONTENT_MAX = 5000

/**
 * 验证用户名
 */
export function validateUsername(username) {
  if (!username || typeof username !== 'string') {
    return { valid: false, message: '用户名不能为空' }
  }

  const trimmed = username.trim()

  if (trimmed.length < 2) {
    return { valid: false, message: '用户名至少2个字符' }
  }

  if (trimmed.length > 20) {
    return { valid: false, message: '用户名最多20个字符' }
  }

  if (!USERNAME_REGEX.test(trimmed)) {
    return { valid: false, message: '用户名只能包含中文、英文、数字和下划线' }
  }

  return { valid: true, message: '用户名格式正确' }
}

/**
 * 验证问题标题
 */
export function validateTitle(title) {
  if (!title || typeof title !== 'string') {
    return { valid: false, message: '标题不能为空' }
  }

  const trimmed = title.trim()

  if (trimmed.length < TITLE_MIN) {
    return { valid: false, message: `标题至少${TITLE_MIN}个字符` }
  }

  if (trimmed.length > TITLE_MAX) {
    return { valid: false, message: `标题最多${TITLE_MAX}个字符` }
  }

  // 检查恶意脚本
  if (/<script|javascript:|on\w+=/i.test(trimmed)) {
    return { valid: false, message: '标题包含非法字符' }
  }

  return { valid: true, message: '标题格式正确' }
}

/**
 * 验证问题/回答内容
 */
export function validateContent(content) {
  if (!content || typeof content !== 'string') {
    return { valid: false, message: '内容不能为空' }
  }

  const trimmed = content.trim()

  if (trimmed.length < CONTENT_MIN) {
    return { valid: false, message: `内容至少${CONTENT_MIN}个字符` }
  }

  if (trimmed.length > CONTENT_MAX) {
    return { valid: false, message: `内容最多${CONTENT_MAX}个字符` }
  }

  // 检查恶意脚本
  if (/<script|javascript:|on\w+=/i.test(trimmed)) {
    return { valid: false, message: '内容包含非法字符' }
  }

  return { valid: true, message: '内容格式正确' }
}

/**
 * 扫描敏感词
 */
export function scanSensitiveWords(text) {
  if (!text || typeof text !== 'string') return []

  const matches = []
  const lowerText = text.toLowerCase()

  for (const word of ALL_SENSITIVE_WORDS) {
    const lowerWord = word.toLowerCase()
    if (lowerText.includes(lowerWord)) {
      matches.push(word)
    }
  }

  return [...new Set(matches)] // 去重
}

/**
 * 检查内容是否包含敏感词
 */
export function containsSensitiveWords(text) {
  return scanSensitiveWords(text).length > 0
}

/**
 * 过滤敏感词（替换为*）
 */
export function filterSensitiveWords(text, replacement = '*') {
  if (!text || typeof text !== 'string') return ''

  let result = text

  for (const word of ALL_SENSITIVE_WORDS) {
    const regex = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
    result = result.replace(regex, replacement.repeat(word.length))
  }

  return result
}

/**
 * 综合内容审核
 */
export function moderateContent(text) {
  if (!text) {
    return { valid: false, message: '内容不能为空' }
  }

  // 1. 检查敏感词
  const sensitiveMatches = scanSensitiveWords(text)
  if (sensitiveMatches.length > 0) {
    return {
      valid: false,
      message: `内容包含违规词汇：${sensitiveMatches.slice(0, 3).join('、')}${sensitiveMatches.length > 3 ? '...' : ''}`,
      level: 'block',
      matches: sensitiveMatches
    }
  }

  // 2. 检查脚本注入
  if (/<script|javascript:|on\w+=/i.test(text)) {
    return {
      valid: false,
      message: '内容包含非法脚本',
      level: 'block'
    }
  }

  // 3. 检查内容长度
  if (text.length < CONTENT_MIN) {
    return {
      valid: false,
      message: `内容至少${CONTENT_MIN}个字符`,
      level: 'warning'
    }
  }

  if (text.length > CONTENT_MAX) {
    return {
      valid: false,
      message: `内容最多${CONTENT_MAX}个字符`,
      level: 'warning'
    }
  }

  return {
    valid: true,
    message: '内容审核通过',
    level: 'safe'
  }
}
