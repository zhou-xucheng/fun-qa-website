/**
 * ============================================
 * 敏感词库 - 违禁词过滤系统
 * ============================================
 * 用于内容审核、违禁词检测和过滤
 * 分类管理敏感词，便于维护和扩展
 */

// 政治敏感词
export const POLITICAL_WORDS = [
  '敏感政治词汇1', '敏感政治词汇2', '敏感政治词汇3'
]

// 暴力恐怖词
export const VIOLENCE_WORDS = [
  '暴力', '恐怖', '血腥', '杀人', '虐待'
]

// 色情低俗词
export const ADULT_WORDS = [
  '色情', '低俗', '露骨', '黄色', '成人内容'
]

// 辱骂攻击词
export const ABUSE_WORDS = [
  '傻逼', '操你妈', '去死', '垃圾', '废物',
  '智障', '脑残', '死全家', '卖国', '汉奸'
]

// 广告推广词
export const ADVERTISING_WORDS = [
  '推广', '广告', '刷单', '微信', 'QQ', '联系方式',
  '加我', '加群', '邀请', '返利', '佣金',
  '赚钱', '兼职', '日结', '低成本高回报'
]

// 赌博相关
export const GAMBLING_WORDS = [
  '赌博', '博彩', '投注', '下注', '赌场'
]

// 毒品相关
export const DRUG_WORDS = [
  '毒品', '吸毒', '贩毒', '麻古', '冰毒'
]

// 诈骗相关
export const SCAM_WORDS = [
  '诈骗', '骗局', '骗钱', '欺诈', '黑平台'
]

// 其他违规词
export const OTHER_WORDS = [
  '违法', '犯罪', '非法', '违禁'
]

// 合并所有敏感词
export const ALL_SENSITIVE_WORDS = [
  ...POLITICAL_WORDS,
  ...VIOLENCE_WORDS,
  ...ADULT_WORDS,
  ...ABUSE_WORDS,
  ...ADVERTISING_WORDS,
  ...GAMBLING_WORDS,
  ...DRUG_WORDS,
  ...SCAM_WORDS,
  ...OTHER_WORDS
]

// 导出分类统计
export const SENSITIVE_WORD_STATS = {
  political: POLITICAL_WORDS.length,
  violence: VIOLENCE_WORDS.length,
  adult: ADULT_WORDS.length,
  abuse: ABUSE_WORDS.length,
  advertising: ADVERTISING_WORDS.length,
  gambling: GAMBLING_WORDS.length,
  drug: DRUG_WORDS.length,
  scam: SCAM_WORDS.length,
  other: OTHER_WORDS.length,
  total: ALL_SENSITIVE_WORDS.length
}
