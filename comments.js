import { Router } from 'express';
import { getDB } from './db.js';
import { requireAuth } from './auth.js';
import { validateContent, moderateContent } from './validator.js';
const router = Router();

// 获取回答的评论列表
router.get('/by-answer/:answerId', (req, res) => {
  const db = getDB();
  const comments = db.getComments(req.params.answerId);
  res.json({ success: true, data: comments });
});

// 发布评论（需要登录验证 + 内容审核 + 发布限制）
router.post('/', requireAuth, (req, res) => {
  const db = getDB();
  const { answerId, content } = req.body;

  // 1. 发布频率检查
  const limitCheck = db.checkPublishLimit(req.auth.userId, 'comment');
  if (!limitCheck.canPublish) {
    return res.status(429).json({ success: false, message: limitCheck.message });
  }

  // 2. 验证回答ID
  if (!answerId) {
    return res.status(400).json({ success: false, message: '回答ID不能为空' });
  }

  // 3. 验证内容
  if (!content?.trim()) {
    return res.status(400).json({ success: false, message: '评论内容不能为空' });
  }

  if (content.length > 500) {
    return res.status(400).json({ success: false, message: '评论最多500个字符' });
  }

  // 4. 敏感词检测
  const moderateResult = moderateContent(content);
  if (!moderateResult.valid) {
    return res.status(400).json({ success: false, message: moderateResult.message });
  }

  // 5. 检查回答是否存在
  const answer = db.state.answers.find(a => a.id === answerId && !a.deletedAt);
  if (!answer) {
    return res.status(404).json({ success: false, message: '回答不存在' });
  }

  // 6. 创建评论
  const comment = db.createComment({
    answerId,
    authorId: req.auth.userId,
    content: content.trim()
  });

  // 7. 记录发布行为
  db.logPublish(req.auth.userId, 'comment');

  // 8. 通知回答作者
  if (answer.authorId !== req.auth.userId) {
    const commenter = db.getUserById(req.auth.userId);
    const question = db.getQuestion(answer.questionId);
    db.addNotification({
      toUserId: answer.authorId,
      type: 'comment',
      content: `${commenter?.username || '某人'}评论了你的回答: "${content.slice(0, 20)}..."`,
    });
  }

  res.json({ success: true, data: comment });
});

// 删除评论
router.delete('/:id', requireAuth, (req, res) => {
  const db = getDB();
  const result = db.deleteComment(req.params.id, req.auth.userId);
  if (!result.success) {
    return res.status(result.status || 400).json({ success: false, message: result.message });
  }
  res.json({ success: true, message: result.message });
});

export default router;
