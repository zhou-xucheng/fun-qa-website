import express from 'express';
import cors from 'cors';
import { getDB } from './db.js';
import { signToken, requireAuth } from './auth.js';

const app = express();
const PORT = process.env.PORT || 3019;

app.use(cors());
app.use(express.json());

// 中间件
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`${req.method} ${req.path} ${res.statusCode} ${ms}ms`);
  });
  next();
});

// 路由
import categoriesRouter from './routes/categories.js';
import questionsRouter from './routes/questions.js';
import answersRouter from './routes/answers.js';
import usersRouter from './routes/users.js';
import notificationsRouter from './routes/notifications.js';
import commentsRouter from './routes/comments.js';

app.use('/api/categories', categoriesRouter);
app.use('/api/questions', questionsRouter);
app.use('/api/answers', answersRouter);
app.use('/api/users', usersRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/comments', commentsRouter);

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'fun-qa-backend', timestamp: new Date().toISOString() });
});

// 统计
app.get('/api/stats', (req, res) => {
  const db = getDB();
  res.json({ success: true, data: db.getStats() });
});

// 排行榜
app.get('/api/leaderboard', (req, res) => {
  const db = getDB();
  const limit = parseInt(req.query.limit) || 10;
  const leaderboard = db.getLeaderboard(limit);
  res.json({ success: true, data: leaderboard });
});

// 今日精选问题
app.get('/api/daily-question', (req, res) => {
  const db = getDB();
  const question = db.getDailyQuestion();
  if (!question) return res.status(404).json({ success: false, message: '暂无数据' });
  res.json({ success: true, data: question });
});

// 热门话题标签
app.get('/api/hot-tags', (req, res) => {
  const db = getDB();
  const limit = parseInt(req.query.limit) || 10;
  const tags = db.getHotTags(limit);
  res.json({ success: true, data: tags });
});

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: '接口不存在' });
});

app.listen(PORT, () => {
  console.log(`✅ 整活研究院 API 运行中: http://localhost:${PORT}`);
});
