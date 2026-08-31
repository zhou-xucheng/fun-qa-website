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

router.get('/overview', (req, res) => {
  res.json({ success: true, data: getDB().getAdminOverview() });
});

router.get('/reports', (req, res) => {
  const data = getDB().getReports({
    limit: req.query.limit,
    status: req.query.status,
    targetType: req.query.targetType,
  });
  res.json({ success: true, data });
});

router.get('/audit-log', (req, res) => {
  const db = getDB();
  const page = db.getAuditLogPage({
    limit: req.query.limit,
    offset: req.query.offset,
    action: req.query.action,
    targetType: req.query.targetType,
  });
  res.json({
    success: true,
    data: page.items,
    meta: {
      total: page.total,
      limit: page.limit,
      offset: page.offset,
      hasMore: page.hasMore,
    },
  });
});

router.get('/deleted-content', (req, res) => {
  const db = getDB();
  const data = db.getDeletedContent({
    limit: req.query.limit,
    targetType: req.query.targetType,
  });
  res.json({ success: true, data });
});

router.patch('/reports/:id', (req, res) => {
  const result = getDB().resolveReport(req.params.id, {
    status: req.body?.status,
    note: req.body?.note,
    expectedStatus: req.body?.expectedStatus,
    actorId: req.auth.userId,
  });
  if (!result.success) return res.status(result.status).json(result);
  res.json({ success: true, data: result.report });
});

router.post('/deleted-content/:targetType/:id/restore', (req, res) => {
  const result = getDB().restoreDeletedContent(
    req.params.targetType,
    req.params.id,
    req.auth.userId,
  );
  if (!result.success) return res.status(result.status).json(result);
  res.json({ success: true, data: result });
});

router.get('/content/:targetType/:id', (req, res) => {
  const result = getDB().getAdminContent(req.params.targetType, req.params.id);
  if (!result.success) return res.status(result.status).json(result);
  res.json({ success: true, data: result.record });
});

router.patch('/content/:targetType/:id', (req, res) => {
  const result = getDB().updateContent(
    req.params.targetType,
    req.params.id,
    req.body || {},
    req.auth.userId,
  );
  if (!result.success) return res.status(result.status).json(result);
  res.json({ success: true, data: result });
});

export default router;
