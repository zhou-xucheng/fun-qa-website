import { Router } from 'express';
import { getDB } from './db.js';
import { signToken, requireAuth } from './auth.js';
import bcrypt from 'bcryptjs';
import { validateUsername } from './validator.js';
const router = Router();

// 快速登录（支持游客浏览，仅发布时需要验证）
router.post('/quick-login', async (req, res) => {
  if (process.env.ALLOW_QUICK_LOGIN !== 'true') {
    return res.status(403).json({ success: false, message: '快速登录仅用于显式开启的本地演示环境' });
  }
  const db = getDB();
  const { username } = req.body;

  // 验证用户名
  const validation = validateUsername(username);
  if (!validation.valid) {
    return res.status(400).json({ success: false, message: validation.message });
  }

  const trimmedUsername = username.trim();

  // 检查用户名是否已被使用
  const existingRecord = db.getUserRecordByUsername(trimmedUsername);
  if (existingRecord) {
    if (existingRecord.password) {
      return res.status(409).json({ success: false, message: '该用户名已设置密码，请使用密码登录' });
    }
    const existingUser = db.getUserById(existingRecord.id);
    const token = await signToken({ userId: existingUser.id, username: existingUser.username });
    return res.json({ success: true, data: { user: existingUser, token } });
  }

  // 创建新用户
  const user = db.createUser(trimmedUsername, '');
  const token = await signToken({ userId: user.id, username: user.username });
  res.json({ success: true, data: { user, token } });
});

// 注册（严格验证）
router.post('/register', async (req, res) => {
  const db = getDB();
  const { username, password } = req.body;

  // 验证用户名
  const validation = validateUsername(username);
  if (!validation.valid) {
    return res.status(400).json({ success: false, message: validation.message });
  }

  const trimmedUsername = username.trim();
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    return res.status(400).json({ success: false, message: '密码长度必须为 8–72 个字符' });
  }

  // 检查用户名是否已被使用
  if (db.getUserRecordByUsername(trimmedUsername)) {
    return res.status(400).json({ success: false, message: '用户名已被使用，请换一个' });
  }

  // 创建用户
  const hashed = await bcrypt.hash(password, 10);
  const user = db.createUser(trimmedUsername, hashed);
  const token = await signToken({ userId: user.id, username: user.username });
  res.status(201).json({ success: true, data: { user, token } });
});

// 登录
router.post('/login', async (req, res) => {
  const db = getDB();
  const { username, password } = req.body;

  // 验证用户名
  const validation = validateUsername(username);
  if (!validation.valid) {
    return res.status(400).json({ success: false, message: validation.message });
  }

  const userRecord = db.getUserRecordByUsername(username?.trim());
  if (!userRecord?.password || typeof password !== 'string') {
    return res.status(401).json({ success: false, message: '用户名或密码错误' });
  }

  const ok = await bcrypt.compare(password, userRecord.password);
  if (!ok) return res.status(401).json({ success: false, message: '用户名或密码错误' });

  const user = db.getUserById(userRecord.id);
  const token = await signToken({ userId: user.id, username: user.username });
  res.json({ success: true, data: { user, token } });
});

// 当前用户
router.get('/me', requireAuth, (req, res) => {
  const db = getDB();
  const user = db.getUserById(req.auth.userId);
  if (!user) return res.status(404).json({ success: false, message: '用户不存在' });
  const stats = db.getUserStats(req.auth.userId);
  res.json({ success: true, data: { ...stats } });
});

// 用户主页
router.get('/:id', (req, res) => {
  const db = getDB();
  const user = db.getUserById(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: '用户不存在' });

  const stats = db.getUserStats(req.params.id);
  
  // 获取用户的问题
  const questions = db.state.questions
    .filter(q => !q.deletedAt && q.authorId === req.params.id)
    .map(q => ({
      id: q.id,
      title: q.title,
      upvoteCount: q.upvoteCount || 0,
      viewCount: q.viewCount || 0,
      createdAt: q.createdAt,
      timeAgo: db._timeAgo ? db._timeAgo(q.createdAt) : '最近'
    }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 20);

  // 获取用户的回答（需要关联问题标题）
  const answers = db.state.answers
    .filter(a => !a.deletedAt && a.authorId === req.params.id)
    .filter(a => db.state.questions.some(q => q.id === a.questionId && !q.deletedAt))
    .map(a => {
      const question = db.state.questions.find(q => q.id === a.questionId);
      return {
        id: a.id,
        questionId: a.questionId,
        questionTitle: question?.title || '未知问题',
        content: a.content,
        upvoteCount: a.upvoteCount || 0,
        createdAt: a.createdAt,
        timeAgo: db._timeAgo ? db._timeAgo(a.createdAt) : '最近'
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 20);

  // 获取用户的评论
  const comments = db.state.comments
    ? db.state.comments
        .filter(c => !c.deletedAt && c.authorId === req.params.id)
        .filter(c => db.state.answers.some(a => a.id === c.answerId && !a.deletedAt))
        .map(c => {
          const answer = db.state.answers.find(a => a.id === c.answerId);
          const question = answer ? db.state.questions.find(q => q.id === answer.questionId) : null;
          return {
            id: c.id,
            answerId: c.answerId,
            questionTitle: question?.title || '未知问题',
            answerPreview: answer ? answer.content.slice(0, 50) + '...' : '未知回答',
            content: c.content,
            createdAt: c.createdAt,
            timeAgo: db._timeAgo ? db._timeAgo(c.createdAt) : '最近'
          };
        })
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 20)
    : [];

  res.json({ success: true, data: { ...stats, questions, answers, comments } });
});

export default router;
