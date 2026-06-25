/**
 * ============================================
 * 整活研究院 - 工具函数
 * ============================================
 * 统一的工具函数，方便复用和维护
 */

/**
 * 从数组中随机选取一个元素
 */
export function pickRandom(arr) {
  if (!arr || arr.length === 0) return null
  return arr[Math.floor(Math.random() * arr.length)]
}

/**
 * 获取当前日期在一年中的第几天（用于每日轮换）
 */
export function getDayOfYear() {
  const now = new Date()
  const start = new Date(now.getFullYear(), 0, 0)
  return Math.floor((now - start) / 86400000)
}

/**
 * 时间格式化（相对时间）
 */
export function timeAgo(dateStr) {
  if (!dateStr) return ''
  const diff = Date.now() - new Date(dateStr).getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  if (diff < 2592000000) return `${Math.floor(diff / 86400000)}天前`
  return new Date(dateStr).toLocaleDateString('zh-CN')
}

/**
 * 复制文本到剪贴板
 */
export async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return true
  }
  // Fallback
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  const ok = document.execCommand('copy')
  document.body.removeChild(ta)
  return ok
}

/**
 * 防抖函数
 */
export function debounce(fn, delay = 300) {
  let timer = null
  return (...args) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
}

/**
 * 格式化数字（超过1000显示为1k）
 */
export function formatNumber(num) {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`
  return num?.toString() || '0'
}

/**
 * 截断文本
 */
export function truncate(text, maxLen = 100) {
  if (!text) return ''
  const str = String(text)
  return str.length > maxLen ? str.slice(0, maxLen) + '...' : str
}

/**
 * 清除HTML标签
 */
export function stripHtml(html) {
  return String(html).replace(/[#*`>_\-\n]/g, '').trim()
}

/**
 * 生成唯一ID
 */
export function generateId() {
  return Math.random().toString(36).substring(2, 9)
}
