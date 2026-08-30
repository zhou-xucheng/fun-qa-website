import { Router } from 'express';
import { getDB } from './db.js';
import { requireAuth, optionalAuth } from './auth.js';
import { validateContent, moderateContent } from './validator.js';
const router = Router();

// 按问题获取回答
router.get('/by-question/:questionId', optionalAuth, (req, res) => {
  const db = getDB();
  const userId = req.auth?.userId;
  const answers = db.getAnswers(req.params.questionId, userId);
  res.json({ success: true, data: answers });
});

// 发布回答（需要登录验证 + 内容审核 + 发布限制）
router.post('/', requireAuth, (req, res) => {
  const db = getDB();
  const { questionId, content } = req.body;

  // 1. 发布频率检查
  const limitCheck = db.checkPublishLimit(req.auth.userId, 'answer');
  if (!limitCheck.canPublish) {
    return res.status(429).json({ success: false, message: limitCheck.message });
  }

  // 2. 验证问题ID
  if (!questionId) {
    return res.status(400).json({ success: false, message: '问题ID不能为空' });
  }

  // 3. 验证内容
  const contentValidation = validateContent(content);
  if (!contentValidation.valid) {
    return res.status(400).json({ success: false, message: contentValidation.message });
  }

  // 4. 内容审核（敏感词检测）
  const moderateResult = moderateContent(content);
  if (!moderateResult.valid) {
    return res.status(400).json({ success: false, message: moderateResult.message });
  }

  // 5. 检查问题是否存在
  const question = db.getQuestion(questionId);
  if (!question) {
    return res.status(404).json({ success: false, message: '问题不存在' });
  }

  // 6. 创建回答
  const answer = db.createAnswer({
    questionId,
    authorId: req.auth.userId,
    content: content.trim()
  });

  // 7. 记录发布行为
  db.logPublish(req.auth.userId, 'answer');

  // 8. 通知问题作者
  if (question.authorId !== req.auth.userId) {
    const answerer = db.getUserById(req.auth.userId);
    db.addNotification({
      toUserId: question.authorId,
      type: 'answer',
      content: `${answerer?.username || '某人'}回答了你的问题: "${question.title.slice(0, 30)}"`,
    });
  }

  res.json({ success: true, data: answer });
});

// 点赞/取消点赞回答（切换）
router.post('/:id/upvote', requireAuth, (req, res) => {
  const db = getDB();
  const result = db.upvoteAnswer(req.params.id, req.auth.userId);
  if (!result.success) return res.status(404).json({ success: false, message: '回答不存在' });
  res.json({ 
    success: result.success, 
    data: { upvoted: result.upvoted, count: result.count },
    message: result.upvoted ? '点赞成功' : '已取消点赞'
  });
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
    targetType: 'answer',
    targetId: req.params.id,
    reporterId: req.auth.userId,
    reason: normalizedReason
  });
  if (!result.success) return res.status(result.status).json(result);
  res.json({ success: true, message: '举报已提交，我们会尽快处理' });
});

// 删除回答
router.delete('/:id', requireAuth, (req, res) => {
  const db = getDB();
  const result = db.deleteAnswer(req.params.id, req.auth.userId);
  if (!result.success) {
    return res.status(result.status || 400).json({ success: false, message: result.message });
  }
  res.json({ success: true, message: result.message });
});

export default router;
