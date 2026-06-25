/**
 * ============================================
 * 整活研究院 - 常量与素材库
 * ============================================
 * 所有整活素材、颜色、配置集中管理
 * 方便后续维护和扩展
 */

// ============ 应用信息 ============
export const APP_INFO = {
  name: '整活研究院',
  tagline: '沙雕问题研究所',
  description: '一个认真搞笑的沙雕社区',
  version: '2.0.0'
}

// ============ 霓虹配色 ============
export const COLORS = {
  pink: '#ff2d78',
  cyan: '#00f5d4',
  purple: '#9b5de5',
  yellow: '#ffbe0b',
  orange: '#ff6b35',
  green: '#00f58c',
}

// ============ 分类配置 ============
export const CATEGORIES = {
  silly: { name: '沙雕提问', icon: '🤪', tagClass: 'tag-silly' },
  life: { name: '生活哲学', icon: '🧠', tagClass: 'tag-life' },
  work: { name: '职场整活', icon: '💼', tagClass: 'tag-work' },
  love: { name: '恋爱百科', icon: '💕', tagClass: 'tag-love' },
  tech: { name: '科技幻想', icon: '🚀', tagClass: 'tag-tech' },
  cold: { name: '冷知识', icon: '❄️', tagClass: 'tag-cold' },
}

export const getCategoryConfig = (slug) => CATEGORIES[slug] || CATEGORIES.silly

// ============ 用户等级配置 ============
export const LEVELS = [
  { min: 0, title: '整活小白', icon: '🌱', color: 'text-gray-400' },
  { min: 100, title: '整活新人', icon: '⭐', color: 'text-amber-400' },
  { min: 300, title: '整活能手', icon: '🔥', color: 'text-orange-400' },
  { min: 600, title: '整活大师', icon: '💎', color: 'text-blue-400' },
  { min: 1000, title: '整活专家', icon: '🏆', color: 'text-purple-400' },
  { min: 2000, title: '整活传奇', icon: '👑', color: 'text-yellow-400' },
]

export const getLevel = (reputation) => {
  let level = LEVELS[0]
  for (const lv of LEVELS) if (reputation >= lv.min) level = lv
  const next = LEVELS.find(l => l.min > reputation) || null
  const progress = next ? Math.min(100, Math.floor((reputation - level.min) / (next.min - level.min) * 100)) : 100
  return { ...level, progress, nextTitle: next?.title }
}

// ============ 用户头像池 ============
export const USER_AVATARS = ['😂', '🤣', '🤪', '🤡', '💀', '🙈', '🐟', '🦥', '🦄', '🍜', '🦊', '🐱', '🐶', '🐸', '🦁', '🐰', '🐼', '🐨', '🦥']

// ============ 随机表情池 ============
export const FUNNY_EMOJIS = ['🔥', '💯', '😂', '🤣', '✨', '🎭', '🎪', '🌚', '👀', '💀']

// ============ 整活素材库 ============
export const BANNER_QUOTES = [
  "🏆 今日整活主题：假装自己很会工作",
  "🎭 本网站所有答案均由沙雕人类编写，AI 甘拜下风",
  "🧠 99% 的人看完这里的问答会笑出声，另外 1% 已经笑死",
  "🔥 温馨提示：上班偷看请务必调成静音",
  "💀 本社区平均整活指数 250，你拉低了多少？",
  "✨ 据不可靠统计，回答本网站问题时智商下降 30%，快乐值 +100",
  "🎪 这里不解决问题，只解决你的好心情",
  "😂 郑重声明：如果你笑了，那就是我们的问题",
]

export const MOYU_QUOTES = [
  "老板以为我在思考方案，其实我在思考中午吃什么。",
  "工作就像一杯水，装满了总会溢出来，所以我选择不装。",
  "今日摸鱼成就：✓ 开会发呆 2小时 ✓ 假装很忙 8小时 ✓ 上厕所 10次",
  "我不是在摸鱼，我是在原地带薪思考人生。",
  "高效工作的秘诀是——永远不要第一个完成任务，否则会有更多任务。",
  "每天最认真工作的时候是老板回头那 0.5 秒。",
  "摸鱼的最高境界：看起来很忙，其实在想晚上吃什么。",
  "老板说今天要高效工作——我高效地摸了一整天鱼。",
]

export const LEAVE_TEMPLATES = [
  { title: "宠物戏精版", content: "老板，我的猫今天心情不好，它需要我在家陪伴，否则它会抑郁。（真的，我家猫的表情你没见过）" },
  { title: "身体不适版（通用）", content: "领导，我肚子有点不舒服（其实是早上吃多了），想在家休息半天，顺便远程盯一下工作。" },
  { title: "家庭事务版", content: "老板，我妈说今天要过来给我相亲，我不去的话她就亲自送我到公司来，您看...?" },
  { title: "不可抗力版", content: "领导，我家门口的地铁站今早临时关闭了，我正在步行穿越整个城市去上班，预计...可能...明天才能到。" },
  { title: "维修师傅版", content: "老板，我家空调/冰箱/洗衣机/热水器突然坏了，师傅一会儿就来，他说只来今天不来我就凉了。" },
  { title: "睡眠不足版", content: "领导，昨晚失眠到凌晨4点，现在眼睛是两条缝，我怕去公司会把您看成另一个领导，先在家补个觉。" },
]

export const VERSAILLES_TEMPLATES = [
  { title: "凡尔赛·晒加班", content: "唉真的好烦，明明是我效率太高提前完成了工作，结果领导非要让我早点下班，我只是想在公司多学习一会儿啊...🥺" },
  { title: "凡尔赛·晒财富", content: "今天真倒霉，车库里又没位置了，只能把车停在 500 米外走路回家，好累哦，都怪老公买太多车。" },
  { title: "凡尔赛·晒颜值", content: "真的好讨厌，每次剪头发理发师都说我长得太好看剪不好，可是我只是想剪个普通的发型啊！😭" },
  { title: "凡尔赛·晒工作", content: "老板说要给我升职，但我不想啊，升职了就不能每天准时下班去喝奶茶了，烦恼。" },
]

export const TOXIC_QUOTES = [
  "努力不一定成功，但不努力一定很舒服。",
  "你所有的不快乐，都是因为穷。",
  "比你优秀的人还在比你努力，那你努力还有什么用？",
  "996 是福报，因为还有 007。",
  "工资低不要怪公司，要怪自己——怪自己为什么找不到工资更高的公司。",
  "今天不努力工作，明天努力找工作。",
  "只要是石头，到哪里都不会发光的。",
  "失败并不可怕，可怕的是你还相信这句话。",
  "条条大路通罗马，而有些人就生在罗马。",
  "生活不止眼前的苟且，还有读不懂的诗和去不了的远方。",
]

export const DICE_CHALLENGES = [
  "给最近联系人里第3个人发'在吗'然后截图",
  "用emoji写一首诗发朋友圈（不可见人分组）",
  "假装信号不好，给老板发'您好，请问是BOSS直聘吗'",
  "把手机语言换成英语坚持用1小时",
  "给自己唱一首生日歌并录音",
  "用方言朗读这段文字",
  "模仿影视剧里的反派笑声笑30秒",
  "闭上眼睛随机打开一首歌，跟着唱30秒",
  "给5年后的自己发一条微信",
  "把手机倒过来使用5分钟",
  "假装自己是美食博主，介绍面前任意物品",
  "模仿领导的语气回复这条消息",
]

export const LUCK_TEST_QUESTIONS = [
  { q: "你今天早上几点起的？", a: [{ t: "6点前", s: -10 }, { t: "6-8点", s: 5 }, { t: "8-10点", s: 15 }, { t: "睡到自然醒", s: 20 }] },
  { q: "早饭吃了吗？", a: [{ t: "吃了丰盛的", s: 10 }, { t: "随便吃了点", s: 5 }, { t: "没吃", s: -5 }] },
  { q: "出门踩到狗屎了吗？", a: [{ t: "踩了！", s: 30 }, { t: "差点踩到", s: 10 }, { t: "没有", s: -10 }] },
  { q: "坐电梯超载了吗？", a: [{ t: "超了！所有人看我", s: 25 }, { t: "差一点", s: 5 }, { t: "顺利", s: -5 }] },
]

export const FUNNY_ANSWERS = [
  "—— 这个回答我给满分",
  "—— 笑死我了哈哈哈哈",
  "—— 你真是个人才",
  "—— 大师，我悟了",
  "—— 我也是这样！",
  "—— 这波在大气层",
  "—— 建议纳入年度沙雕大赏",
  "—— 你是什么段位？",
]

export const DAILY_WISDOMS = [
  "今天的摸鱼就是为了明天更好地摸鱼。",
  "世界上最远的距离不是生与死，而是我上班了，你还在休假。",
  "人生就像跷跷板，要么低要么高，中间那段叫工资。",
  "摸鱼是门艺术，会摸鱼的人才是真正的艺术家。",
  "上班的意义在于——有钱摸鱼。",
  "别跟我谈理想，我的理想就是不上班。",
  "如果上班可以摸鱼，那我愿意摸一辈子。",
  "周一到周五：活着。周六周日：生活。",
]

// ============ 运气测试结果 ============
export const getLuckResult = (score) => {
  if (score >= 70) return { level: '极幸运', emoji: '🌟', color: 'text-neon-yellow', desc: '今天出门捡钱都不意外！' }
  if (score >= 50) return { level: '小幸运', emoji: '🍀', color: 'text-neon-cyan', desc: '今天会有小惊喜哦~' }
  if (score >= 30) return { level: '普通', emoji: '😐', color: 'text-gray-400', desc: '平平淡淡才是真' }
  if (score >= 10) return { level: '略衰', emoji: '😅', color: 'text-orange-400', desc: '今天小心点，别惹事' }
  return { level: '超级倒霉', emoji: '💀', color: 'text-neon-pink', desc: '建议今天宅家，别出门...' }
}
