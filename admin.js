import { Router } from 'express';
import { createHash } from 'crypto';
import { requireAuth } from './auth.js';
import { getDB } from './db.js';

const router = Router();
const MAX_AUDIT_EXPORT_ROWS = 1000;

function configuredAdminIds() {
  return new Set(
    (process.env.ADMIN_USER_IDS || '').split(',').map(value => value.trim()).filter(Boolean),
  );
}

function csvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const protectedValue = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${protectedValue.replaceAll('"', '""')}"`;
}

function auditCsv(items) {
  const columns = [
    'id', 'created_at', 'action', 'target_type', 'target_id',
    'actor_id', 'owner_id', 'reason', 'metadata_json',
  ];
  const rows = items.map(item => [
    item.id,
    item.createdAt,
    item.action,
    item.targetType,
    item.targetId,
    item.actorId,
    item.ownerId,
    item.reason,
    JSON.stringify(item.metadata || {}),
  ].map(csvCell).join(','));
  return `\uFEFF${columns.map(csvCell).join(',')}\r\n${rows.join('\r\n')}${rows.length ? '\r\n' : ''}`;
}

function requireAdmin(req, res, next) {
  const db = getDB();
  const user = db.state.users.find(item => item.id === req.auth.userId);
  if (user?.role !== 'admin' && !configuredAdminIds().has(req.auth.userId)) {
    return res.status(403).json({ success: false, message: '仅管理员可访问审计数据' });
  }
  next();
}

router.use(requireAuth, requireAdmin);

router.get('/overview', (req, res) => {
  res.json({ success: true, data: getDB().getAdminOverview() });
});

router.get('/users', (req, res) => {
  const page = getDB().getUsersPage({
    limit: req.query.limit,
    offset: req.query.offset,
    role: req.query.role,
    query: req.query.q,
  });
  res.json({
    success: true,
    data: page.items.map(user => ({
      ...user,
      configuredAdmin: configuredAdminIds().has(user.id),
    })),
    meta: {
      total: page.total,
      limit: page.limit,
      offset: page.offset,
      hasMore: page.hasMore,
      querySource: page.querySource,
    },
  });
});

router.patch('/users/:id/role', (req, res) => {
  if (req.params.id === req.auth.userId) {
    return res.status(409).json({ success: false, message: '不能在当前会话中修改自己的管理员角色' });
  }
  if (configuredAdminIds().has(req.params.id)) {
    return res.status(409).json({
      success: false,
      message: '该用户由 ADMIN_USER_IDS 授权，需修改部署环境配置而不是数据库角色',
    });
  }
  const result = getDB().updateUserRole(req.params.id, {
    role: req.body?.role,
    expectedRole: req.body?.expectedRole,
    reason: req.body?.reason,
    actorId: req.auth.userId,
  });
  if (!result.success) {
    return res.status(result.status).json({
      success: false,
      message: result.message,
      ...(result.currentRole ? { currentRole: result.currentRole } : {}),
    });
  }
  return res.json({ success: true, data: result });
});

router.get('/reports', (req, res) => {
  const page = getDB().getReportsPage({
    limit: req.query.limit,
    offset: req.query.offset,
    status: req.query.status,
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
      querySource: page.querySource,
    },
  });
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
      querySource: page.querySource,
    },
  });
});

router.get('/audit-log/export', (req, res) => {
  const requestedLimit = Number(req.query.limit);
  const limit = Number.isInteger(requestedLimit)
    ? Math.min(MAX_AUDIT_EXPORT_ROWS, Math.max(1, requestedLimit))
    : MAX_AUDIT_EXPORT_ROWS;
  const page = getDB().getAuditLogPage({
    limit,
    offset: 0,
    action: req.query.action,
    targetType: req.query.targetType,
    maxLimit: MAX_AUDIT_EXPORT_ROWS,
  });
  const exported = page.items.length;
  const truncated = exported < page.total;
  const csv = auditCsv(page.items);
  const sha256 = createHash('sha256').update(csv, 'utf8').digest('hex');
  const exportEvent = getDB().recordAuditExport({
    actorId: req.auth.userId,
    action: req.query.action,
    targetType: req.query.targetType,
    total: page.total,
    exported,
    truncated,
    sha256,
  });
  const date = new Date().toISOString().slice(0, 10);
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="audit-log-${date}.csv"`,
    'X-Audit-Total': String(page.total),
    'X-Audit-Exported': String(exported),
    'X-Audit-Truncated': String(truncated),
    'X-Audit-Export-SHA256': sha256,
    'X-Audit-Export-Event-ID': exportEvent.id,
  });
  res.send(csv);
});

router.get('/deleted-content', (req, res) => {
  const db = getDB();
  const page = db.getDeletedContentPage({
    limit: req.query.limit,
    offset: req.query.offset,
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
      querySource: page.querySource,
    },
  });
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
