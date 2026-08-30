import { Router } from 'express';
import { getDB } from './db.js';
import { requireAuth, optionalAuth } from './auth.js';
import { validateTitle, validateContent, moderateContent } from './validator.js';
const router = Router();

// 获取问题列表
router.get('/', (req, res) => {
  const db = getDB();
  const { sort, limit, category, q } = req.query;
  const questions = db.getQuestions({ sort, limit: limit ? parseInt(limit) : 30, category, q });
  res.json({ success: true, data: questions });
});

// 热门问题
router.get('/hot', (req, res) => {
  const db = getDB();
  const hot = db.getHotQuestions(10);
  res.json({ success: true, data: hot });
});

// 问题详情
router.get('/:id', optionalAuth, (req, res) => {
  const db = getDB();
  const question = db.getQuestion(req.params.id);
  if (!question) return res.status(404).json({ success: false, message: '问题不存在' });
  
  // 如果用户已登录，返回点赞和收藏状态
  const userId = req.auth?.userId;
  if (userId) {
    const upvoted = db.isQuestionUpvoted(req.params.id, userId);
    const favorited = db.isFavorited(req.params.id, userId);
    res.json({ success: true, data: { ...question, isUpvoted: upvoted, isFavorited: favorited } });
  } else {
    res.json({ success: true, data: question });
  }
});

// 相关问题
router.get('/:id/related', (req, res) => {
  const db = getDB();
  const related = db.getRelated(req.params.id);
  res.json({ success: true, data: related });
});

// 发布问题（需要登录验证 + 内容审核 + 发布限制）
router.post('/', requireAuth, (req, res) => {
  const db = getDB();
  const { title, content, categorySlug, tags } = req.body;

  // 1. 发布频率检查
  const limitCheck = db.checkPublishLimit(req.auth.userId, 'question');
  if (!limitCheck.canPublish) {
    return res.status(429).json({ success: false, message: limitCheck.message });
  }

  // 2. 验证标题
  const titleValidation = validateTitle(title);
  if (!titleValidation.valid) {
    return res.status(400).json({ success: false, message: titleValidation.message });
  }

  // 3. 验证内容
  const contentValidation = validateContent(content);
  if (!contentValidation.valid) {
    return res.status(400).json({ success: false, message: contentValidation.message });
  }

  // 4. 内容审核（敏感词检测）
  const moderateResult = moderateContent(title + ' ' + (content || ''));
  if (!moderateResult.valid) {
    return res.status(400).json({ success: false, message: moderateResult.message });
  }

  // 5. 处理分类
  let categoryId = 'c1';
  if (categorySlug) {
    const cats = db.getCategories();
    const cat = cats.find(c => c.slug === categorySlug);
    if (cat) categoryId = cat.id;
  }

  // 6. 创建问题
  const question = db.createQuestion({
    title: title.trim(),
    content: content?.trim() || '',
    categoryId,
    authorId: req.auth.userId,
    tags: Array.isArray(tags) ? tags.slice(0, 5) : [] // 限制标签数量
  });

  // 7. 记录发布行为
  db.logPublish(req.auth.userId, 'question');

  res.json({ success: true, data: question });
});

// 点赞/取消点赞（切换）
router.post('/:id/upvote', requireAuth, (req, res) => {
  const db = getDB();
  const result = db.upvoteQuestion(req.params.id, req.auth.userId);
  if (!result.success) return res.status(404).json({ success: false, message: '问题不存在' });
  res.json({ 
    success: result.success, 
    data: { upvoted: result.upvoted, count: result.count },
    message: result.upvoted ? '点赞成功' : '已取消点赞'
  });
});

// 收藏
router.post('/:id/favorite', requireAuth, (req, res) => {
  const db = getDB();
  const result = db.createFavorite(req.params.id, req.auth.userId);
  if (!result.success) return res.status(result.status).json(result);
  res.status(result.created ? 201 : 200).json({ success: true, message: result.message });
});

// 取消收藏
router.delete('/:id/favorite', requireAuth, (req, res) => {
  const db = getDB();
  db.removeFavorite(req.params.id, req.auth.userId);
  res.json({ success: true, message: '已取消收藏' });
});

// 举报
router.post('/:id/report', requireAuth, (req, res) => {
  const db = getDB();
  const { reason } = req.body;
  const normalizedReason = typeof reason === 'string' ? reason.trim() : '';
  if (normalizedReason.length < 4 || normalizedReason.length > 500) {
    return res.status(400).json({ success: false, message: '举报原因需为 4–500 个字符' });
  }
  const result = db.createReport({
    targetType: 'question',
    targetId: req.params.id,
    reporterId: req.auth.userId,
    reason: normalizedReason
  });
  if (!result.success) return res.status(result.status).json(result);
  res.json({ success: true, message: '举报已提交，我们会尽快处理' });
});

// 删除问题
router.delete('/:id', requireAuth, (req, res) => {
  const db = getDB();
  const result = db.deleteQuestion(req.params.id, req.auth.userId);
  if (!result.success) {
    return res.status(result.status || 400).json({ success: false, message: result.message });
  }
  res.json({ success: true, message: result.message });
});

export default router;
