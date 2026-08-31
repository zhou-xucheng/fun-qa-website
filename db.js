import path from 'path';
import { randomUUID } from 'crypto';
import { fileURLToPath } from 'url';
import { openSqliteStateStore } from './sqlite-store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATABASE_FILE = process.env.DB_FILE
  ? path.resolve(process.env.DB_FILE)
  : path.join(__dirname, 'data', 'fun-qa.sqlite');
const legacyDataPath = process.env.LEGACY_DATA_FILE || process.env.DATA_FILE;
const LEGACY_DATA_FILE = legacyDataPath
  ? path.resolve(legacyDataPath)
  : path.join(__dirname, 'data', 'fun-qa-data.json');

const DEFAULT_DATA = {
  users: [
    { id: 'u1', username: '摸鱼大师🎣', email: 'u1@test.com', password: '', avatar: '🎣', bio: '专业摸鱼三十年', createdAt: '2025-01-01T00:00:00Z', reputation: 1200 },
    { id: 'u2', username: '沙雕网友😂', email: 'u2@test.com', password: '', avatar: '😂', bio: '我来搞笑的', createdAt: '2025-01-02T00:00:00Z', reputation: 800 },
    { id: 'u3', username: '职场老油条💼', email: 'u3@test.com', password: '', avatar: '💼', bio: '摸鱼从我开始', createdAt: '2025-01-03T00:00:00Z', reputation: 600 },
    { id: 'u4', username: '科技极客🤖', email: 'u4@test.com', password: '', avatar: '🤖', bio: 'AI时代的弄潮儿', createdAt: '2025-01-04T00:00:00Z', reputation: 400 },
    { id: 'u5', username: '恋爱小能手💕', email: 'u5@test.com', password: '', avatar: '💕', bio: '单身狗の自救指南', createdAt: '2025-01-05T00:00:00Z', reputation: 300 },
    { id: 'u6', username: '冷知识大王❄️', email: 'u6@test.com', password: '', avatar: '❄️', bio: '你知道吗？企鹅会求婚哦~', createdAt: '2025-01-06T00:00:00Z', reputation: 200 }
  ],
  categories: [
    { id: 'c1', name: '沙雕提问', slug: 'silly', icon: '🤪', description: '沙雕问题欢乐多', order: 1, questionCount: 5 },
    { id: 'c2', name: '生活哲学', slug: 'life', icon: '🧠', description: '生活中的哲学', order: 2, questionCount: 4 },
    { id: 'c3', name: '职场整活', slug: 'work', icon: '💼', description: '摸鱼艺术', order: 3, questionCount: 4 },
    { id: 'c4', name: '恋爱百科', slug: 'love', icon: '💕', description: '恋爱那些事', order: 4, questionCount: 3 },
    { id: 'c5', name: '科技幻想', slug: 'tech', icon: '🚀', description: '科技与未来', order: 5, questionCount: 2 },
    { id: 'c6', name: '冷知识', slug: 'cold', icon: '❄️', description: '稀奇古怪的知识', order: 6, questionCount: 2 }
  ],
  questions: [
    { id: 'q1', title: '如何在开会时假装认真记笔记？', content: '如题，每次开会我都想认真记笔记，但是写着写着就走神了。老板讲的东西太无聊了，听得我昏昏欲睡。有没有什么好方法可以让我看起来很认真，实际上在神游？', categoryId: 'c3', authorId: 'u1', upvoteCount: 952, viewCount: 12340, favoriteCount: 234, createdAt: '2025-06-10T10:00:00Z', tags: ['职场', '摸鱼', '生存指南'], answers: [] },
    { id: 'q2', title: '领导说"辛苦了"到底是什么意思？', content: '今天加班到很晚，领导拍了拍我的肩膀说"辛苦了"。这是在夸我吗？还是暗示我活干得不够好？在线等，挺急的！', categoryId: 'c3', authorId: 'u2', upvoteCount: 876, viewCount: 9876, favoriteCount: 189, createdAt: '2025-06-11T14:30:00Z', tags: ['职场', '领导', '加班'], answers: [] },
    { id: 'q3', title: '相亲对象问我有什么爱好，我说"躺着"，还有救吗？', content: '今天去相亲，对方问有什么爱好。我脱口而出"躺着"。空气突然安静了。对方笑着说"你真幽默"，但我知道这不是幽默。我是不是完了？', categoryId: 'c4', authorId: 'u5', upvoteCount: 765, viewCount: 8765, favoriteCount: 156, createdAt: '2025-06-12T09:15:00Z', tags: ['相亲', '恋爱', '社死'], answers: [] },
    { id: 'q4', title: '如何优雅地拒绝同事蹭车？', content: '同事天天蹭我的车上下班，还嫌我开车太慢。我说油价涨了，他说"那下次我请你喝奶茶"。我该怎么优雅地拒绝？', categoryId: 'c3', authorId: 'u3', upvoteCount: 698, viewCount: 7654, favoriteCount: 134, createdAt: '2025-06-13T16:45:00Z', tags: ['职场', '同事', '蹭车'], answers: [] },
    { id: 'q5', title: '年终奖发了个锤子，怎么体面地发朋友圈？', content: '今天发年终奖了，打开一看是个锤子形状的摆件。这玩意儿淘宝9块9包邮。我妈问我发了什么，我该怎么说？', categoryId: 'c3', authorId: 'u3', upvoteCount: 654, viewCount: 6543, favoriteCount: 123, createdAt: '2025-06-14T11:20:00Z', tags: ['年终奖', '职场', '段子'], answers: [] },
    { id: 'q6', title: '如果你的宠物会说话，第一句会说什么？', content: '我家猫每天早上5点准时踩我脸。如果它会说话，第一句肯定不是"主人早上好"，而是"起来！给我倒猫粮！"大家觉得宠物会说什么？', categoryId: 'c1', authorId: 'u2', upvoteCount: 612, viewCount: 5432, favoriteCount: 112, createdAt: '2025-06-15T08:00:00Z', tags: ['宠物', '搞笑', '脑洞'], answers: [] },
    { id: 'q7', title: '企鹅竟然会求婚？还有什么冷知识颠覆认知？', content: '今天看到企鹅用石头求婚，太震惊了！大家还知道什么类似的冷知识吗？动物界的迷惑行为还有哪些？', categoryId: 'c6', authorId: 'u6', upvoteCount: 534, viewCount: 4321, favoriteCount: 98, createdAt: '2025-06-16T13:30:00Z', tags: ['企鹅', '动物', '冷知识'], answers: [] },
    { id: 'q8', title: '女朋友说"随便"点什么外卖最好？', content: '女朋友说"随便，你决定吧"。我点了黄焖鸡，她说太辣了。我点了清汤面，她说太淡了。我点了麻辣烫，她说太油了。到底点什么？？？', categoryId: 'c4', authorId: 'u5', upvoteCount: 598, viewCount: 4987, favoriteCount: 87, createdAt: '2025-06-17T19:00:00Z', tags: ['恋爱', '外卖', '女友'], answers: [] },
    { id: 'q9', title: '同事在朋友圈晒加班，我该怎么回复显得我也很忙？', content: '同事A晚上10点发朋友圈："又是加班到深夜的一天，加油！"配图是一张电脑桌面的照片。同事B评论"辛苦了"，同事C评论"注意身体"。我该回复什么显得我也很忙？', categoryId: 'c3', authorId: 'u1', upvoteCount: 567, viewCount: 4567, favoriteCount: 76, createdAt: '2025-06-18T22:15:00Z', tags: ['朋友圈', '职场', '凡尔赛'], answers: [] },
    { id: 'q10', title: '如果可以隐身一天，你最想做什么？', content: '如题，我最想隐身去公司茶水间听听同事们都在背后说我什么。你们呢？', categoryId: 'c1', authorId: 'u2', upvoteCount: 523, viewCount: 3876, favoriteCount: 65, createdAt: '2025-06-19T07:30:00Z', tags: ['脑洞', '隐身', '幻想'], answers: [] },
    { id: 'q11', title: '拔智齿前最后一顿饭吃什么最划算？', content: '下周要去拔智齿，听说之后只能喝粥。我在想拔之前最后一顿吃什么最划算？火锅？烧烤？还是直接吃三顿自助餐？', categoryId: 'c2', authorId: 'u6', upvoteCount: 489, viewCount: 3456, favoriteCount: 54, createdAt: '2025-06-20T12:00:00Z', tags: ['智齿', '美食', '拔牙'], answers: [] },
    { id: 'q12', title: '如何让老板主动给我涨工资？', content: '我不好意思主动开口谈薪资，怕显得功利。但我工作量确实很大。有没有什么办法让老板"主动"发现我的价值？', categoryId: 'c3', authorId: 'u3', upvoteCount: 456, viewCount: 2987, favoriteCount: 43, createdAt: '2025-06-21T15:30:00Z', tags: ['涨薪', '职场', '老板'], answers: [] },
    { id: 'q13', title: '猫和狗哪个更懂你？', content: '我家猫看到我哭的时候会蹭我的腿，我家狗看到我哭的时候会跟着我叫。我不知道哪个更让我感动。你们觉得猫和狗哪个更懂人？', categoryId: 'c2', authorId: 'u2', upvoteCount: 423, viewCount: 2654, favoriteCount: 32, createdAt: '2025-06-22T10:45:00Z', tags: ['猫', '狗', '宠物'], answers: [] },
    { id: 'q14', title: '第一次去女朋友家，紧张到说不出话怎么办？', content: '下周要去见未来岳父岳母，我平时挺能说的，但一想到要见家长就紧张得说不出话。有没有什么缓解紧张的技巧？在线等！', categoryId: 'c4', authorId: 'u5', upvoteCount: 398, viewCount: 2345, favoriteCount: 21, createdAt: '2025-06-23T08:00:00Z', tags: ['见家长', '紧张', '恋爱'], answers: [] },
    { id: 'q15', title: 'AI能不能写出比我老板画的饼更好的PPT？', content: '我老板每次开会都画饼，说什么"今年完成任务就去马尔代夫团建"。结果呢？马尔代夫变成了公司楼下小饭馆。AI画的饼会不会更香？', categoryId: 'c5', authorId: 'u4', upvoteCount: 376, viewCount: 1987, favoriteCount: 18, createdAt: '2025-06-24T14:20:00Z', tags: ['AI', 'PPT', '老板'], answers: [] },
    { id: 'q16', title: '人类能不能实现永生？', content: '随着科技发展，意识上传或者克隆技术会不会让人类实现某种意义上的永生？如果能永生，你会选择永生吗？', categoryId: 'c5', authorId: 'u4', upvoteCount: 345, viewCount: 1876, favoriteCount: 15, createdAt: '2025-06-25T09:00:00Z', tags: ['永生', '科技', '未来'], answers: [] },
    { id: 'q17', title: '地铁上遇到前任，要不要打招呼？', content: '今天地铁上遇到前任了。我们对视了0.5秒然后同时移开了视线。整个车厢的空气都凝固了。我该打招呼吗？还是假装看风景？', categoryId: 'c4', authorId: 'u5', upvoteCount: 312, viewCount: 1654, favoriteCount: 12, createdAt: '2025-06-26T18:30:00Z', tags: ['前任', '地铁', '尴尬'], answers: [] },
    { id: 'q18', title: '为什么周一早上的闹钟永远叫不醒我？', content: '我设了5个闹钟，从6点到8点，但只有8点那个闹钟叫我的时候我才真正醒来。这是不是身体在欺骗我？我怎么才能让身体相信6点起床是一件很快乐的事？', categoryId: 'c2', authorId: 'u1', upvoteCount: 287, viewCount: 1432, favoriteCount: 9, createdAt: '2025-06-27T07:00:00Z', tags: ['起床', '闹钟', '周一'], answers: [] },
    { id: 'q19', title: '在厕所刷手机被老板撞见，该怎么解释？', content: '今天在厕所蹲坑刷手机，老板推门进来拿纸巾。我们四目相对，空气凝固了。老板说"你也来上厕所啊"，然后转身就走了。我该怎么挽回形象？', categoryId: 'c3', authorId: 'u3', upvoteCount: 265, viewCount: 1298, favoriteCount: 7, createdAt: '2025-06-28T16:00:00Z', tags: ['厕所', '社死', '老板'], answers: [] },
    { id: 'q20', title: '为什么我养的植物比养的宠物还难活？', content: '我先后养死了仙人掌、绿萝、多肉植物、吊兰...连号称"死不了"的绿萝我都养死了。但我养了一只猫，它活蹦乱跳的。是不是我天生不适合养植物？', categoryId: 'c2', authorId: 'u2', upvoteCount: 243, viewCount: 1087, favoriteCount: 5, createdAt: '2025-06-29T11:00:00Z', tags: ['植物', '养死', '宠物'], answers: [] }
  ],
  answers: [
    { id: 'a1', questionId: 'q1', authorId: 'u2', content: '作为十年摸鱼老司机，我教你几招：\n\n1. 笔记本挡住脸，假装在记，实际在画火柴人\n2. 键盘上放个笔记本，双手放键盘上装模作样\n3. 不停点头，时不时皱眉表示在思考\n4. 眼神时不时看向PPT，然后低头狂写\n\n最重要的是表情管理！要时不时表现出恍然大悟的样子。', upvoteCount: 520, createdAt: '2025-06-10T11:30:00Z' },
    { id: 'a2', questionId: 'q1', authorId: 'u3', content: '我都是用手机备忘录假装记笔记，其实是在偷偷刷知乎。屏幕亮度调最低，翻页的时候要自然。', upvoteCount: 234, createdAt: '2025-06-10T12:00:00Z' },
    { id: 'a3', questionId: 'q2', authorId: 'u1', content: '根据我十年的职场经验，领导说"辛苦了"有三种含义：\n\n1. 真心感谢你 = 这次真的辛苦了\n2. 客气话 = 你走吧别加班了\n3. 暗示 = 你辛苦了但是加班费没有\n\n教你一个判断方法：看他说完之后有没有下文。如果没有下文，就是客气话。如果接着说"但还要继续加油"，那就是第三种。', upvoteCount: 432, createdAt: '2025-06-11T15:00:00Z' },
    { id: 'a4', questionId: 'q3', authorId: 'u2', content: '别慌！你还有救！\n\n你可以补救说："我的爱好是躺着思考人生，思考的问题包括：中午吃什么，晚上吃什么，明天吃什么..."\n\n幽默感拉满，说不定对方会觉得你很有意思。自信一点！', upvoteCount: 345, createdAt: '2025-06-12T10:00:00Z' },
    { id: 'a5', questionId: 'q4', authorId: 'u1', content: '经典问题！教你几招：\n\n1. "最近油价涨得厉害，我准备改坐地铁了，你看看有没有顺路的"（暗示你自己想办法）\n2. "我最近要早起送孩子，可能不太方便"（如果有孩子的话）\n3. 直接搬家（终极方案）\n\n奶茶那点钱连油费零头都不够，别被道德绑架了！', upvoteCount: 298, createdAt: '2025-06-13T17:00:00Z' },
    { id: 'a6', questionId: 'q5', authorId: 'u3', content: '发朋友圈的话术我都帮你想好了：\n\n方案A（正能量）："收到公司精心准备的年终礼物，沉甸甸的都是责任！新的一年继续加油💪"\n\n方案B（凡尔赛）："说实话有点小失望，没想到年终奖这么重..."\n\n方案C（真实）：配图锤子，写"谢谢老板，这锤子刚好用来敲核桃"', upvoteCount: 276, createdAt: '2025-06-14T12:00:00Z' },
    { id: 'a7', questionId: 'q6', authorId: 'u6', content: '我家猫如果会说话，第一句肯定是：\n\n"铲屎的，你今天铲屎了吗？还没？那你还愣着干嘛？"\n\n第二句："那个罐头是不是该开了？我都看了你八个小时了你没发现吗？"\n\n第三句："别摸我了，你手太热/太冷/太重/太轻了"\n\n养猫的人都知道，猫永远是对的。', upvoteCount: 198, createdAt: '2025-06-15T09:00:00Z' },
    { id: 'a8', questionId: 'q8', authorId: 'u1', content: '血泪教训！我研究出了"随便"翻译器：\n\n"随便" = 你点一个，如果我说不行，那就是我不想吃那个\n"你决定吧" = 我没想法但我怕担责\n\n正确做法：给她两个选择，"黄焖鸡 or 麻辣烫？"这样她只能二选一，你就赢了。\n\n记住：开放式问题=送命题，封闭式问题=保命符。', upvoteCount: 187, createdAt: '2025-06-17T20:00:00Z' }
  ],
  notifications: [],
  favorites: [],
  upvotedQuestions: [],
  upvotedAnswers: [],
  comments: [],
  reports: [],
  auditLog: [],
  publishLog: [] // 发布记录：{userId, type, timestamp}
};

class DB {
  constructor(store) {
    this._store = store;
    this.state = store.state;
    this._ensureSchema();
  }

  _ensureSchema() {
    for (const key of ['users', 'categories', 'questions', 'answers', 'notifications', 'favorites', 'upvotedQuestions', 'upvotedAnswers', 'comments', 'reports', 'publishLog', 'auditLog']) {
      if (!Array.isArray(this.state[key])) this.state[key] = [];
    }
  }

  _isActive(record) {
    return Boolean(record && !record.deletedAt);
  }

  _softDelete(record, { actorId, reason, cascadeFrom = null }) {
    if (!this._isActive(record)) return false;
    record.deletedAt = new Date().toISOString();
    record.deletedBy = actorId;
    record.deletionReason = reason || '用户主动删除';
    if (cascadeFrom) record.deletionCascadeFrom = cascadeFrom;
    return true;
  }

  _appendAudit({ action, actorId, targetType, targetId, ownerId, reason, metadata = {} }) {
    const entry = {
      id: `audit-${randomUUID()}`,
      action,
      actorId,
      targetType,
      targetId,
      ownerId,
      reason: reason || '用户主动删除',
      metadata,
      createdAt: new Date().toISOString(),
    };
    this.state.auditLog.push(entry);
    return entry;
  }

  _save() {
    try {
      this._store.save(this.state);
    } catch (error) {
      console.error('SQLite save error:', error.message);
      throw error;
    }
  }

  getStorageInfo() {
    return { ...this._store.info };
  }

  close() {
    this._store.close();
  }

  _timeAgo(dateStr) {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    if (diff < 2592000000) return `${Math.floor(diff / 86400000)}天前`;
    return new Date(dateStr).toLocaleDateString('zh-CN');
  }

  // 平台统计
  getStats() {
    return {
      users: this.state.users.length,
      questions: this.state.questions.filter(item => this._isActive(item)).length,
      answers: this.state.answers.filter(item => this._isActive(item)).length,
      categories: this.state.categories.length
    };
  }

  // 分类
  getCategories() {
    const cats = this.state.categories.map(c => ({
      ...c,
      questionCount: this.state.questions.filter(q => this._isActive(q) && q.categoryId === c.id).length
    }));
    cats.sort((a, b) => a.order - b.order);
    return cats;
  }

  getCategory(slug) {
    return this.state.categories.find(c => c.slug === slug) || null;
  }

  // 问题
  getQuestions({ sort = 'hot', limit = 30, category, q } = {}) {
    let qs = this.state.questions.filter(question => this._isActive(question)).map(question => {
      const cat = this.state.categories.find(c => c.id === question.categoryId);
      const author = this.state.users.find(u => u.id === question.authorId);
      const answerCount = this.state.answers.filter(a => this._isActive(a) && a.questionId === question.id).length;
      return {
        ...question,
        categoryName: cat?.name,
        categorySlug: cat?.slug,
        user: author ? { id: author.id, username: author.username, avatar: author.avatar } : null,
        answerCount,
        timeAgo: this._timeAgo(question.createdAt)
      };
    });

    if (category) {
      const cat = this.getCategory(category);
      if (cat) qs = qs.filter(q => q.categoryId === cat.id);
    }
    if (q) {
      const keyword = q.toLowerCase();
      qs = qs.filter(item => item.title.toLowerCase().includes(keyword) || (item.content || '').toLowerCase().includes(keyword));
    }

    if (sort === 'hot') {
      qs.sort((a, b) => (b.upvoteCount + b.viewCount * 0.1) - (a.upvoteCount + a.viewCount * 0.1));
    } else if (sort === 'new') {
      qs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return qs.slice(0, limit);
  }

  getHotQuestions(limit = 5) {
    return this.getQuestions({ sort: 'hot', limit })
      .slice(0, limit)
      .map(q => ({ id: q.id, title: q.title, upvoteCount: q.upvoteCount }));
  }

  getQuestion(id) {
    const question = this.state.questions.find(q => q.id === id && this._isActive(q));
    if (!question) return null;
    const cat = this.state.categories.find(c => c.id === question.categoryId);
    const author = this.state.users.find(u => u.id === question.authorId);
    const answerCount = this.state.answers.filter(a => this._isActive(a) && a.questionId === id).length;
    return {
      ...question,
      categoryName: cat?.name,
      categorySlug: cat?.slug,
      user: author ? { id: author.id, username: author.username, avatar: author.avatar } : null,
      answerCount,
      timeAgo: this._timeAgo(question.createdAt)
    };
  }

  getRelated(id) {
    const q = this.getQuestion(id);
    if (!q) return [];
    return this.state.questions
      .filter(item => this._isActive(item) && item.id !== id && (item.categoryId === q.categoryId || item.tags?.some(t => q.tags?.includes(t))))
      .slice(0, 5)
      .map(item => ({ id: item.id, title: item.title, upvoteCount: item.upvoteCount }));
  }

  createQuestion(data) {
    const id = 'q' + Date.now();
    const question = {
      id, title: data.title, content: data.content || '',
      categoryId: data.categoryId || 'c1', authorId: data.authorId,
      upvoteCount: 0, viewCount: 0, favoriteCount: 0,
      createdAt: new Date().toISOString(),
      tags: data.tags || [],
      answers: []
    };
    this.state.questions.unshift(question);
    this._save();
    return { ...question, user: this.getUserById(data.authorId) };
  }

  upvoteQuestion(id, userId) {
    const key = `${userId}_${id}`;
    const q = this.state.questions.find(q => q.id === id && this._isActive(q));
    if (!q) return { success: false, upvoted: false, count: 0 };
    
    const idx = this.state.upvotedQuestions.indexOf(key);
    if (idx >= 0) {
      // 已点赞，取消点赞
      this.state.upvotedQuestions.splice(idx, 1);
      if (q.upvoteCount > 0) q.upvoteCount--;
      this._save();
      return { success: true, upvoted: false, count: q.upvoteCount };
    } else {
      // 未点赞，点赞
      q.upvoteCount++;
      this.state.upvotedQuestions.push(key);
      this._save();
      return { success: true, upvoted: true, count: q.upvoteCount };
    }
  }

  isQuestionUpvoted(id, userId) {
    const key = `${userId}_${id}`;
    return this.state.upvotedQuestions.includes(key);
  }

  isFavorited(questionId, userId) {
    return this.state.favorites.some(f => f.questionId === questionId && f.userId === userId)
      && this.state.questions.some(question => question.id === questionId && this._isActive(question));
  }

  createFavorite(questionId, userId) {
    if (!this.state.questions.some(question => question.id === questionId && this._isActive(question))) {
      return { success: false, status: 404, message: '问题不存在' };
    }
    if (this.state.favorites.find(f => f.questionId === questionId && f.userId === userId)) {
      return { success: true, created: false, message: '已收藏' };
    }
    this.state.favorites.push({ questionId, userId, createdAt: new Date().toISOString() });
    const q = this.state.questions.find(q => q.id === questionId);
    if (q) q.favoriteCount++;
    this._save();
    return { success: true, created: true, message: '收藏成功' };
  }

  removeFavorite(questionId, userId) {
    const idx = this.state.favorites.findIndex(f => f.questionId === questionId && f.userId === userId);
    if (idx < 0) return false;
    this.state.favorites.splice(idx, 1);
    const q = this.state.questions.find(q => q.id === questionId);
    if (q && q.favoriteCount > 0) q.favoriteCount--;
    this._save();
    return true;
  }

  // 回答
  getAnswers(questionId, userId = null) {
    return this.state.answers
      .filter(a => this._isActive(a) && a.questionId === questionId)
      .map(a => {
        const author = this.state.users.find(u => u.id === a.authorId);
        const q = this.state.questions.find(q => q.id === questionId);
        const result = {
          ...a,
          user: author ? { id: author.id, username: author.username, avatar: author.avatar } : null,
          timeAgo: this._timeAgo(a.createdAt),
          questionTitle: q?.title
        };
        if (userId) {
          result.isUpvoted = this.isAnswerUpvoted(a.id, userId);
        }
        return result;
      })
      .sort((a, b) => b.upvoteCount - a.upvoteCount);
  }

  createAnswer(data) {
    const id = 'a' + Date.now();
    const answer = {
      id, questionId: data.questionId, authorId: data.authorId,
      content: data.content, upvoteCount: 0, createdAt: new Date().toISOString()
    };
    this.state.answers.push(answer);
    this._save();
    const author = this.state.users.find(u => u.id === data.authorId);
    return { ...answer, user: author ? { id: author.id, username: author.username, avatar: author.avatar } : null };
  }

  upvoteAnswer(id, userId) {
    const key = `${userId}_${id}`;
    const a = this.state.answers.find(a => a.id === id && this._isActive(a));
    if (!a) return { success: false, upvoted: false, count: 0 };
    
    const idx = this.state.upvotedAnswers.indexOf(key);
    if (idx >= 0) {
      // 已点赞，取消点赞
      this.state.upvotedAnswers.splice(idx, 1);
      if (a.upvoteCount > 0) a.upvoteCount--;
      this._save();
      return { success: true, upvoted: false, count: a.upvoteCount };
    } else {
      // 未点赞，点赞
      a.upvoteCount++;
      this.state.upvotedAnswers.push(key);
      this._save();
      return { success: true, upvoted: true, count: a.upvoteCount };
    }
  }

  isAnswerUpvoted(id, userId) {
    const key = `${userId}_${id}`;
    return this.state.upvotedAnswers.includes(key);
  }

  // 评论
  getComments(answerId) {
    if (!this.state.comments) this.state.comments = [];
    return this.state.comments
      .filter(c => this._isActive(c) && c.answerId === answerId)
      .map(c => {
        const author = this.state.users.find(u => u.id === c.authorId);
        return {
          ...c,
          user: author ? { id: author.id, username: author.username, avatar: author.avatar } : null,
          timeAgo: this._timeAgo(c.createdAt)
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  createComment(data) {
    if (!this.state.comments) this.state.comments = [];
    const id = 'c' + Date.now();
    const comment = {
      id,
      answerId: data.answerId,
      authorId: data.authorId,
      content: data.content,
      upvoteCount: 0,
      createdAt: new Date().toISOString()
    };
    this.state.comments.push(comment);
    this._save();
    const author = this.state.users.find(u => u.id === data.authorId);
    return { 
      ...comment, 
      user: author ? { id: author.id, username: author.username, avatar: author.avatar } : null,
      timeAgo: this._timeAgo(comment.createdAt)
    };
  }

  deleteComment(id, userId) {
    if (!this.state.comments) this.state.comments = [];
    const idx = this.state.comments.findIndex(c => c.id === id && this._isActive(c));
    if (idx < 0) return { success: false, status: 404, message: '评论不存在' };
    const comment = this.state.comments[idx];
    
    const isCommentAuthor = comment.authorId === userId;
    const answer = this.state.answers.find(a => a.id === comment.answerId && this._isActive(a));
    const isAnswerAuthor = answer?.authorId === userId;
    
    if (!isCommentAuthor && !isAnswerAuthor) {
      return { success: false, status: 403, message: '无权删除此评论' };
    }
    
    const reason = '用户主动删除评论';
    this._softDelete(comment, { actorId: userId, reason });
    this._appendAudit({
      action: 'content.soft_delete', actorId: userId, targetType: 'comment',
      targetId: comment.id, ownerId: comment.authorId, reason,
    });
    this._save();
    return { success: true, message: '删除成功' };
  }

  // 删除问题
  deleteQuestion(id, userId) {
    const idx = this.state.questions.findIndex(q => q.id === id && this._isActive(q));
    if (idx < 0) return { success: false, status: 404, message: '问题不存在' };
    const question = this.state.questions[idx];
    if (question.authorId !== userId) return { success: false, status: 403, message: '只能删除自己的问题' };
    
    const reason = '用户主动删除问题';
    const deletedAnswers = this.state.answers.filter(answer => answer.questionId === id && this._isActive(answer));
    const answerIds = new Set(deletedAnswers.map(answer => answer.id));
    const deletedComments = this.state.comments.filter(comment => answerIds.has(comment.answerId) && this._isActive(comment));
    this._softDelete(question, { actorId: userId, reason });
    deletedAnswers.forEach(answer => this._softDelete(answer, {
      actorId: userId, reason: '所属问题已删除', cascadeFrom: id,
    }));
    deletedComments.forEach(comment => this._softDelete(comment, {
      actorId: userId, reason: '所属问题已删除', cascadeFrom: id,
    }));
    this._appendAudit({
      action: 'content.soft_delete', actorId: userId, targetType: 'question',
      targetId: question.id, ownerId: question.authorId, reason,
      metadata: { cascadedAnswers: deletedAnswers.length, cascadedComments: deletedComments.length },
    });
    this._save();
    return { success: true, message: '删除成功' };
  }

  // 删除回答
  deleteAnswer(id, userId) {
    const idx = this.state.answers.findIndex(a => a.id === id && this._isActive(a));
    if (idx < 0) return { success: false, status: 404, message: '回答不存在' };
    const answer = this.state.answers[idx];
    if (answer.authorId !== userId) return { success: false, status: 403, message: '只能删除自己的回答' };
    
    const reason = '用户主动删除回答';
    const deletedComments = this.state.comments.filter(comment => comment.answerId === id && this._isActive(comment));
    this._softDelete(answer, { actorId: userId, reason });
    deletedComments.forEach(comment => this._softDelete(comment, {
      actorId: userId, reason: '所属回答已删除', cascadeFrom: id,
    }));
    this._appendAudit({
      action: 'content.soft_delete', actorId: userId, targetType: 'answer',
      targetId: answer.id, ownerId: answer.authorId, reason,
      metadata: { cascadedComments: deletedComments.length },
    });
    this._save();
    return { success: true, message: '删除成功' };
  }

  // 举报
  createReport(data) {
    if (!this.state.reports) this.state.reports = [];
    const targetExists = data.targetType === 'question'
      ? this.state.questions.some(item => item.id === data.targetId && this._isActive(item))
      : data.targetType === 'answer'
        ? this.state.answers.some(item => item.id === data.targetId && this._isActive(item))
        : false;
    if (!targetExists) return { success: false, status: 404, message: '举报对象不存在' };
    const duplicate = this.state.reports.find(report =>
      report.targetType === data.targetType &&
      report.targetId === data.targetId &&
      report.reporterId === data.reporterId &&
      report.status === 'pending'
    );
    if (duplicate) return { success: false, status: 409, message: '该内容已举报，正在处理中' };
    const id = 'r' + Date.now();
    const report = {
      id,
      targetType: data.targetType, // question, answer, comment
      targetId: data.targetId,
      reporterId: data.reporterId,
      reason: data.reason,
      status: 'pending', // pending, resolved, rejected
      createdAt: new Date().toISOString()
    };
    this.state.reports.push(report);
    this._save();
    return { success: true, report };
  }

  // 用户
  getUserById(id) {
    const u = this.state.users.find(u => u.id === id);
    if (!u) return null;
    const { password, ...safe } = u;
    return safe;
  }

  getUserByUsername(username) {
    const user = this.getUserRecordByUsername(username);
    if (!user) return null;
    const { password, ...safe } = user;
    return safe;
  }

  getUserRecordByUsername(username) {
    return this.state.users.find(u => u.username === username) || null;
  }

  createUser(username, password) {
    const avatars = ['🦊', '🐱', '🐶', '🐸', '🦁', '🐰', '🐼', '🦄', '🐨', '🦥'];
    const user = {
      id: 'u' + Date.now(), username, password: password || '',
      avatar: avatars[Math.floor(Math.random() * avatars.length)],
      bio: '我是新来的整活人', createdAt: new Date().toISOString(), reputation: 50
    };
    this.state.users.push(user);
    this._save();
    const { password: _, ...safe } = user;
    return safe;
  }

  getUserStats(userId) {
    const u = this.getUserById(userId);
    if (!u) return null;
    const userQs = this.state.questions.filter(q => this._isActive(q) && q.authorId === userId);
    const userAs = this.state.answers.filter(a => this._isActive(a) && a.authorId === userId);
    const qUpvotes = userQs.reduce((s, q) => s + (q.upvoteCount || 0), 0);
    const aUpvotes = userAs.reduce((s, a) => s + (a.upvoteCount || 0), 0);
    const totalViews = userQs.reduce((s, q) => s + (q.viewCount || 0), 0);
    const reputation = (u.reputation || 50) + userQs.length * 10 + userAs.length * 20 + qUpvotes * 5 + aUpvotes * 10;

    const levels = [
      { min: 0, title: '整活小白', icon: '🌱', color: 'text-gray-400' },
      { min: 100, title: '整活新人', icon: '⭐', color: 'text-amber-400' },
      { min: 300, title: '整活能手', icon: '🔥', color: 'text-orange-400' },
      { min: 600, title: '整活大师', icon: '💎', color: 'text-blue-400' },
      { min: 1000, title: '整活专家', icon: '🏆', color: 'text-purple-400' },
      { min: 2000, title: '整活传奇', icon: '👑', color: 'text-yellow-400' }
    ];
    let level = levels[0];
    for (const lv of levels) if (reputation >= lv.min) level = lv;
    const nextLevel = levels.find(l => l.min > reputation) || null;
    const progress = nextLevel ? Math.min(100, Math.floor((reputation - level.min) / (nextLevel.min - level.min) * 100)) : 100;

    return {
      user: u,
      questionCount: userQs.length,
      answerCount: userAs.length,
      upvoteCount: qUpvotes + aUpvotes,
      totalViews,
      reputation,
      level: { ...level, progress, nextTitle: nextLevel?.title }
    };
  }

  // 排行榜
  getLeaderboard(limit = 10) {
    return this.state.users.map(user => {
      const stats = this.getUserStats(user.id)
      return {
        id: user.id,
        username: user.username,
        avatar: user.avatar,
        reputation: stats?.reputation || user.reputation || 0,
        level: stats?.level?.title || '整活小白',
        questionCount: stats?.questionCount || 0,
        answerCount: stats?.answerCount || 0,
        totalUpvotes: stats?.upvoteCount || 0
      }
    }).sort((a, b) => b.reputation - a.reputation).slice(0, limit)
  }

  // 获取今日精选问题
  getDailyQuestion() {
    const questions = this.state.questions.filter(question => this._isActive(question))
    if (questions.length === 0) return null
    const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000)
    const idx = dayOfYear % questions.length
    const q = questions[idx]
    const cat = this.state.categories.find(c => c.id === q.categoryId)
    const author = this.state.users.find(u => u.id === q.authorId)
    return {
      ...q,
      categoryName: cat?.name,
      categorySlug: cat?.slug,
      user: author ? { id: author.id, username: author.username, avatar: author.avatar } : null,
      timeAgo: this._timeAgo(q.createdAt)
    }
  }

  // 热门话题标签
  getHotTags(limit = 10) {
    const tagCount = {}
    this.state.questions.filter(question => this._isActive(question)).forEach(q => {
      q.tags?.forEach(tag => {
        tagCount[tag] = (tagCount[tag] || 0) + 1
      })
    })
    return Object.entries(tagCount)
      .map(([name, count]) => ({ name, count, trendStatus: 'not-measured' }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit)
  }

  // 通知
  getNotifications(userId) {
    if (!this.state.notifications) this.state.notifications = [];
    return this.state.notifications
      .filter(n => n.toUserId === userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  getUnreadCount(userId) {
    if (!this.state.notifications) this.state.notifications = [];
    return this.state.notifications.filter(n => n.toUserId === userId && !n.read).length;
  }

  markAllAsRead(userId) {
    if (!this.state.notifications) this.state.notifications = [];
    this.state.notifications.forEach(n => { if (n.toUserId === userId) n.read = true; });
    this._save();
    return true;
  }

  addNotification(data) {
    if (!this.state.notifications) this.state.notifications = [];
    const n = { id: 'n' + Date.now(), read: false, createdAt: new Date().toISOString(), ...data };
    this.state.notifications.push(n);
    this._save();
    return n;
  }

  getAuditLogPage({ limit = 50, offset = 0, action, targetType, maxLimit = 200 } = {}) {
    const requestedLimit = Number(limit);
    const requestedOffset = Number(offset);
    const safeMaximum = Math.min(1000, Math.max(1, Number(maxLimit) || 200));
    const safeLimit = Math.min(safeMaximum, Math.max(1, Number.isInteger(requestedLimit) ? requestedLimit : 50));
    const safeOffset = Math.max(0, Number.isInteger(requestedOffset) ? requestedOffset : 0);
    const matches = this.state.auditLog
      .filter(entry => !action || entry.action === action)
      .filter(entry => !targetType || entry.targetType === targetType)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return {
      items: matches.slice(safeOffset, safeOffset + safeLimit),
      total: matches.length,
      limit: safeLimit,
      offset: safeOffset,
      hasMore: safeOffset + safeLimit < matches.length,
    };
  }

  getAuditLog(options = {}) {
    return this.getAuditLogPage(options).items;
  }

  recordAuditExport({ actorId, action, targetType, total, exported, truncated, sha256 }) {
    const entry = this._appendAudit({
      action: 'audit.exported',
      actorId,
      targetType: 'audit_log',
      targetId: `export-${sha256.slice(0, 16)}`,
      ownerId: actorId,
      reason: '管理员导出审计日志',
      metadata: {
        filters: { action: action || null, targetType: targetType || null },
        total,
        exported,
        truncated,
        sha256,
      },
    });
    this._save();
    return entry;
  }

  getDeletedContent({ limit = 50, targetType } = {}) {
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
    const collections = [
      ['question', this.state.questions],
      ['answer', this.state.answers],
      ['comment', this.state.comments],
    ];
    return collections
      .flatMap(([type, records]) => records
        .filter(record => record.deletedAt && (!targetType || targetType === type))
        .map(record => ({ type, ...record })))
      .sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt))
      .slice(0, safeLimit);
  }

  getAdminOverview() {
    return {
      storage: this.getStorageInfo(),
      users: this.state.users.length,
      active: {
        questions: this.state.questions.filter(item => this._isActive(item)).length,
        answers: this.state.answers.filter(item => this._isActive(item)).length,
        comments: this.state.comments.filter(item => this._isActive(item)).length,
      },
      deleted: {
        questions: this.state.questions.filter(item => item.deletedAt).length,
        answers: this.state.answers.filter(item => item.deletedAt).length,
        comments: this.state.comments.filter(item => item.deletedAt).length,
      },
      pendingReports: this.state.reports.filter(item => item.status === 'pending').length,
      audits: this.state.auditLog.length,
    };
  }

  getReportsPage({ limit = 50, offset = 0, status, targetType } = {}) {
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
    const safeOffset = Math.max(0, Number(offset) || 0);
    const matches = this.state.reports
      .filter(report => !status || report.status === status)
      .filter(report => !targetType || report.targetType === targetType)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return {
      items: matches.slice(safeOffset, safeOffset + safeLimit),
      total: matches.length,
      limit: safeLimit,
      offset: safeOffset,
      hasMore: safeOffset + safeLimit < matches.length,
    };
  }

  getReports(options = {}) {
    return this.getReportsPage(options).items;
  }

  resolveReport(id, { status, actorId, note, expectedStatus }) {
    if (!['resolved', 'dismissed'].includes(status)) {
      return { success: false, status: 400, message: '举报状态必须是 resolved 或 dismissed' };
    }
    const report = this.state.reports.find(item => item.id === id);
    if (!report) return { success: false, status: 404, message: '举报不存在' };
    if (expectedStatus !== 'pending') {
      return { success: false, status: 428, message: '缺少举报状态前置条件，请刷新后再处理' };
    }
    if (report.status !== 'pending') {
      return {
        success: false,
        status: 409,
        message: '举报已被其他管理员处理，列表将刷新为最新状态',
        currentStatus: report.status,
      };
    }
    const resolutionNote = String(note || '').trim();
    if (resolutionNote.length < 4 || resolutionNote.length > 500) {
      return { success: false, status: 400, message: '处理备注需为 4–500 个字符' };
    }
    report.status = status;
    report.resolvedAt = new Date().toISOString();
    report.resolvedBy = actorId;
    report.resolutionNote = resolutionNote;
    this._appendAudit({
      action: `report.${status}`,
      actorId,
      targetType: report.targetType,
      targetId: report.targetId,
      ownerId: report.reporterId,
      reason: report.resolutionNote || '管理员处理举报',
      metadata: { reportId: report.id, beforeStatus: 'pending', afterStatus: status },
    });
    this._save();
    return { success: true, report };
  }

  restoreDeletedContent(targetType, id, actorId) {
    const collectionByType = {
      question: this.state.questions,
      answer: this.state.answers,
      comment: this.state.comments,
    };
    const collection = collectionByType[targetType];
    if (!collection) return { success: false, status: 400, message: '不支持的内容类型' };
    const record = collection.find(item => item.id === id);
    if (!record) return { success: false, status: 404, message: '内容不存在' };
    if (!record.deletedAt) return { success: false, status: 409, message: '内容当前未删除' };

    const restored = [];
    const restoreRecord = (type, item) => {
      delete item.deletedAt;
      delete item.deletedBy;
      delete item.deletionReason;
      delete item.deletionCascadeFrom;
      restored.push({ type, id: item.id });
    };
    restoreRecord(targetType, record);
    if (targetType === 'question') {
      for (const answer of this.state.answers.filter(item => item.deletionCascadeFrom === id)) {
        restoreRecord('answer', answer);
      }
      for (const comment of this.state.comments.filter(item => item.deletionCascadeFrom === id)) {
        restoreRecord('comment', comment);
      }
    } else if (targetType === 'answer') {
      for (const comment of this.state.comments.filter(item => item.deletionCascadeFrom === id)) {
        restoreRecord('comment', comment);
      }
    }
    this._appendAudit({
      action: 'content.restore',
      actorId,
      targetType,
      targetId: id,
      ownerId: record.authorId,
      reason: '管理员恢复软删除内容',
      metadata: { restored },
    });
    this._save();
    return { success: true, restored };
  }

  getAdminContent(targetType, id) {
    const collectionByType = {
      question: this.state.questions,
      answer: this.state.answers,
      comment: this.state.comments,
    };
    const collection = collectionByType[targetType];
    if (!collection) return { success: false, status: 400, message: '不支持的内容类型' };
    const record = collection.find(item => item.id === id && this._isActive(item));
    if (!record) return { success: false, status: 404, message: '有效内容不存在' };
    const revision = record.updatedAt || record.createdAt || null;
    return {
      success: true,
      record: {
        id: record.id,
        type: targetType,
        ...(targetType === 'question' ? { title: record.title } : {}),
        content: record.content,
        authorId: record.authorId,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt || null,
        revision,
      },
    };
  }

  updateContent(targetType, id, changes, actorId) {
    const collectionByType = {
      question: this.state.questions,
      answer: this.state.answers,
      comment: this.state.comments,
    };
    const collection = collectionByType[targetType];
    if (!collection) return { success: false, status: 400, message: '不支持的内容类型' };
    const record = collection.find(item => item.id === id && this._isActive(item));
    if (!record) return { success: false, status: 404, message: '有效内容不存在' };
    const currentRevision = record.updatedAt || record.createdAt || null;
    if (typeof changes.expectedRevision !== 'string' || !changes.expectedRevision) {
      return { success: false, status: 428, message: '缺少内容版本，请重新读取后再修订' };
    }
    if (changes.expectedRevision !== currentRevision) {
      return {
        success: false,
        status: 409,
        message: '内容已被其他管理员修改，请重新载入最新版本后再决定是否保存',
        currentRevision,
      };
    }
    const reason = String(changes.reason || '').trim();
    if (reason.length < 4) {
      return { success: false, status: 400, message: '请填写至少 4 个字的修订理由' };
    }
    const allowed = targetType === 'question' ? ['title', 'content'] : ['content'];
    const changedFields = [];
    for (const field of allowed) {
      if (typeof changes[field] !== 'string') continue;
      const value = changes[field].trim();
      if (!value) return { success: false, status: 400, message: `${field} 不能为空` };
      const nextValue = value.slice(0, field === 'title' ? 120 : 10000);
      if (record[field] === nextValue) continue;
      record[field] = nextValue;
      changedFields.push(field);
    }
    if (!changedFields.length) return { success: false, status: 400, message: '没有可更新字段' };
    record.updatedAt = new Date().toISOString();
    this._appendAudit({
      action: 'content.admin_edit', actorId, targetType, targetId: id,
      ownerId: record.authorId, reason: reason.slice(0, 500),
      metadata: { changedFields, beforeRevision: currentRevision, afterRevision: record.updatedAt },
    });
    this._save();
    return { success: true, record, changedFields, revision: record.updatedAt };
  }

  // ==================== 发布限制系统 ====================
  
  /**
   * 检查用户是否可以发布内容
   * @param {string} userId - 用户ID
   * @param {string} type - 发布类型：'question' | 'answer' | 'comment'
   * @returns {{canPublish: boolean, message: string, waitSeconds: number}}
   */
  checkPublishLimit(userId, type) {
    if (!this.state.publishLog) this.state.publishLog = [];
    
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000; // 1小时前
    const oneDayAgo = now - 24 * 60 * 60 * 1000; // 1天前
    
    // 清理过期记录（只保留24小时内的）
    this.state.publishLog = this.state.publishLog.filter(log => {
      const logTime = new Date(log.timestamp).getTime();
      return logTime > oneDayAgo;
    });
    
    // 统计用户最近的发布记录
    const userLogs = this.state.publishLog.filter(log => log.userId === userId && log.type === type);
    
    // 每小时限制
    const hourlyLimit = 10; // 每小时最多发布10条
    const hourlyCount = userLogs.filter(log => new Date(log.timestamp).getTime() > oneHourAgo).length;
    
    // 每天限制
    const dailyLimit = 50; // 每天最多发布50条
    const dailyCount = userLogs.length;
    
    // 检查每小时限制
    if (hourlyCount >= hourlyLimit) {
      const oldestInHour = userLogs
        .filter(log => new Date(log.timestamp).getTime() > oneHourAgo)
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))[0];
      
      const waitMs = new Date(oldestInHour.timestamp).getTime() + 60 * 60 * 1000 - now;
      const waitMinutes = Math.ceil(waitMs / 60000);
      
      return {
        canPublish: false,
        message: `发布太频繁了，请 ${waitMinutes} 分钟后再试。每小时限制发布 ${hourlyLimit} 条。`,
        waitSeconds: Math.ceil(waitMs / 1000)
      };
    }
    
    // 检查每天限制
    if (dailyCount >= dailyLimit) {
      return {
        canPublish: false,
        message: `今日发布次数已达上限（${dailyLimit}条），明天再来整活吧！`,
        waitSeconds: 0
      };
    }
    
    return {
      canPublish: true,
      message: '可以发布',
      waitSeconds: 0
    };
  }
  
  /**
   * 记录发布行为
   * @param {string} userId - 用户ID
   * @param {string} type - 发布类型
   */
  logPublish(userId, type) {
    if (!this.state.publishLog) this.state.publishLog = [];
    this.state.publishLog.push({
      userId,
      type,
      timestamp: new Date().toISOString()
    });
    this._save();
  }
}

const _store = await openSqliteStateStore({
  databaseFile: DATABASE_FILE,
  legacyJsonFile: LEGACY_DATA_FILE,
  defaultData: DEFAULT_DATA,
});
let _instance = new DB(_store);
export function getDB() {
  return _instance;
}
