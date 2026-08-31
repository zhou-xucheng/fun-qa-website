import { Router } from 'express';
import { getDB } from './db.js';
import { requireAuth } from './auth.js';
const router = Router();

router.get('/', requireAuth, (req, res) => {
  const db = getDB();
  const page = db.getNotificationsPage(req.auth.userId, {
    limit: req.query.limit,
    offset: req.query.offset,
  });
  res.json({
    success: true,
    data: { list: page.items, unreadCount: page.unreadCount },
    meta: {
      total: page.total,
      limit: page.limit,
      offset: page.offset,
      hasMore: page.hasMore,
      querySource: page.querySource,
    },
  });
});

router.get('/unread', requireAuth, (req, res) => {
  const db = getDB();
  res.json({ success: true, data: { unreadCount: db.getUnreadCount(req.auth.userId) } });
});

router.post('/read-all', requireAuth, (req, res) => {
  const db = getDB();
  db.markAllAsRead(req.auth.userId);
  res.json({ success: true, message: '全部已读' });
});

router.post('/', requireAuth, (req, res) => {
  const db = getDB();
  const n = db.addNotification({ ...req.body, toUserId: req.auth.userId });
  res.json({ success: true, data: n });
});

export default router;
