import { Router } from 'express';
import { requireAuth } from './auth.js';
import { getDB } from './db.js';

const router = Router();

function requireAdmin(req, res, next) {
  const db = getDB();
  const user = db.state.users.find(item => item.id === req.auth.userId);
  const configuredAdminIds = new Set(
    (process.env.ADMIN_USER_IDS || '').split(',').map(value => value.trim()).filter(Boolean),
  );
  if (user?.role !== 'admin' && !configuredAdminIds.has(req.auth.userId)) {
    return res.status(403).json({ success: false, message: '仅管理员可访问审计数据' });
  }
  next();
}

router.use(requireAuth, requireAdmin);

router.get('/audit-log', (req, res) => {
  const db = getDB();
  const data = db.getAuditLog({
    limit: req.query.limit,
    action: req.query.action,
    targetType: req.query.targetType,
  });
  res.json({ success: true, data });
});

router.get('/deleted-content', (req, res) => {
  const db = getDB();
  const data = db.getDeletedContent({
    limit: req.query.limit,
    targetType: req.query.targetType,
  });
  res.json({ success: true, data });
});

export default router;
