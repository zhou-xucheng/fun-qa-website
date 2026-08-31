import express from 'express';
import cors from 'cors';
import { getDB } from './db.js';
import { createMemoryRateLimiter, httpSecurityHeaders } from './middleware/http-security.js';

const app = express();
const PORT = Number(process.env.PORT) || 3019;
const CORS_ORIGIN = process.env.CORS_ORIGIN || (process.env.NODE_ENV === 'production' ? '' : '*');
const BODY_LIMIT = process.env.BODY_LIMIT || '256kb';
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000;
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX) || 120;
const AUTH_RATE_LIMIT_MAX = Number(process.env.AUTH_RATE_LIMIT_MAX) || 10;
const database = getDB();

const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
if (Number.isInteger(trustProxyHops) && trustProxyHops > 0) app.set('trust proxy', trustProxyHops);

app.disable('x-powered-by');
app.use(cors({
  origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map(origin => origin.trim()).filter(Boolean),
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: [
    'Content-Disposition', 'X-Audit-Total', 'X-Audit-Exported', 'X-Audit-Truncated',
    'X-Audit-Export-SHA256', 'X-Audit-Export-Event-ID',
  ],
  maxAge: 86400,
}));
app.use(httpSecurityHeaders);
app.use(express.json({ limit: BODY_LIMIT }));
app.use('/api', createMemoryRateLimiter({
  scope: 'api', windowMs: RATE_LIMIT_WINDOW_MS, max: RATE_LIMIT_MAX,
}));
app.use('/api/users', createMemoryRateLimiter({
  scope: 'auth',
  windowMs: RATE_LIMIT_WINDOW_MS,
  max: AUTH_RATE_LIMIT_MAX,
  skip: req => req.method === 'OPTIONS'
    || req.method !== 'POST'
    || !['/register', '/login', '/quick-login'].includes(req.path),
}));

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
import categoriesRouter from './categories.js';
import questionsRouter from './questions.js';
import answersRouter from './answers.js';
import usersRouter from './users.js';
import notificationsRouter from './notifications.js';
import commentsRouter from './comments.js';
import adminRouter from './admin.js';

app.use('/api/categories', categoriesRouter);
app.use('/api/questions', questionsRouter);
app.use('/api/answers', answersRouter);
app.use('/api/users', usersRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/comments', commentsRouter);
app.use('/api/admin', adminRouter);

// 健康检查
app.get('/api/health', (req, res) => {
  const storage = database.getStorageInfo();
  res.json({
    status: 'ok',
    service: 'fun-qa-backend',
    timestamp: new Date().toISOString(),
    dataStore: {
      engine: storage.engine,
      schemaVersion: storage.schemaVersion,
      migratedFromLegacyJson: Boolean(storage.migratedFrom),
    },
  });
});

// 统计
app.get('/api/stats', (req, res) => {
  res.json({ success: true, data: database.getStats() });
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

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: '请求内容过大' });
  }
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: '请求 JSON 格式错误' });
  }
  console.error('[api.error]', error);
  return res.status(500).json({ success: false, message: '服务器内部错误' });
});

const server = app.listen(PORT, () => {
  console.log(`✅ 整活研究院 API 运行中: http://localhost:${PORT}`);
});

function shutdown(signal) {
  console.log(`[${signal}] 正在关闭 API`);
  server.close(() => {
    database.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
