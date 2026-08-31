/**
 * 数据初始化脚本
 * 用于清除调试数据，恢复到初始状态
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { openSqliteStateStore } from './sqlite-store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATABASE_FILE = process.env.DB_FILE
  ? path.resolve(process.env.DB_FILE)
  : path.join(__dirname, 'data', 'fun-qa.sqlite');

// 初始数据 - 只保留默认用户和示例问题
const INITIAL_DATA = {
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
  reports: []
};

fs.mkdirSync(path.dirname(DATABASE_FILE), { recursive: true });
let backupFile = null;
if (fs.existsSync(DATABASE_FILE)) {
  backupFile = `${DATABASE_FILE}.before-reset-${new Date().toISOString().replaceAll(':', '-')}`;
  fs.renameSync(DATABASE_FILE, backupFile);
}
const store = await openSqliteStateStore({
  databaseFile: DATABASE_FILE,
  legacyJsonFile: null,
  defaultData: INITIAL_DATA,
});
store.close();

console.log('✅ 数据已重置！所有调试数据已清除。');
console.log(`📁 SQLite 数据库位置: ${DATABASE_FILE}`);
if (backupFile) console.log(`🧯 重置前备份: ${backupFile}`);
console.log(`📊 问题数量: ${INITIAL_DATA.questions.length}`);
console.log(`📊 回答数量: ${INITIAL_DATA.answers.length}`);
console.log(`📊 用户数量: ${INITIAL_DATA.users.length}`);
