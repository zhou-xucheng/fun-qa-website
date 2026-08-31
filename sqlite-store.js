import fs from 'fs';
import path from 'path';
import initSqlJs from 'sql.js';

export const SCHEMA_VERSION = 2;

const COLLECTIONS = [
  'users', 'categories', 'questions', 'answers', 'comments', 'notifications',
  'reports', 'favorites', 'upvotedQuestions', 'upvotedAnswers', 'publishLog', 'auditLog',
];

const TABLES_IN_DELETE_ORDER = [
  'tags', 'comments', 'answers', 'questions', 'notifications', 'audits', 'reports',
  'favorites', 'question_votes', 'answer_votes', 'publish_log', 'categories', 'users',
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function parsePayload(value, table, id) {
  try {
    return JSON.parse(value);
  } catch (error) {
    throw new Error(`SQLite 表 ${table} 的记录 ${id} payload 已损坏: ${error.message}`);
  }
}

function rows(database, sql, parameters = []) {
  const statement = database.prepare(sql);
  const values = [];
  try {
    if (parameters.length) statement.bind(parameters);
    while (statement.step()) values.push(statement.getAsObject());
  } finally {
    statement.free();
  }
  return values;
}

function scalar(database, sql, parameters = []) {
  const result = rows(database, sql, parameters)[0];
  return Number(result?.value || 0);
}

function relationalAdminOverview(database) {
  return {
    querySource: 'relational-sql',
    users: scalar(database, 'SELECT COUNT(*) AS value FROM users'),
    active: {
      questions: scalar(database, 'SELECT COUNT(*) AS value FROM questions WHERE deleted_at IS NULL'),
      answers: scalar(database, 'SELECT COUNT(*) AS value FROM answers WHERE deleted_at IS NULL'),
      comments: scalar(database, 'SELECT COUNT(*) AS value FROM comments WHERE deleted_at IS NULL'),
    },
    deleted: {
      questions: scalar(database, 'SELECT COUNT(*) AS value FROM questions WHERE deleted_at IS NOT NULL'),
      answers: scalar(database, 'SELECT COUNT(*) AS value FROM answers WHERE deleted_at IS NOT NULL'),
      comments: scalar(database, 'SELECT COUNT(*) AS value FROM comments WHERE deleted_at IS NOT NULL'),
    },
    pendingReports: scalar(
      database,
      'SELECT COUNT(*) AS value FROM reports WHERE status = ?',
      ['pending'],
    ),
    audits: scalar(database, 'SELECT COUNT(*) AS value FROM audits'),
  };
}

function relationalReportsPage(database, {
  limit = 50, offset = 0, status, targetType, maxLimit = 200,
} = {}) {
  const requestedLimit = Number(limit);
  const requestedOffset = Number(offset);
  const safeMaximum = Math.min(1000, Math.max(1, Number(maxLimit) || 200));
  const safeLimit = Math.min(
    safeMaximum,
    Math.max(1, Number.isInteger(requestedLimit) ? requestedLimit : 50),
  );
  const safeOffset = Math.max(0, Number.isInteger(requestedOffset) ? requestedOffset : 0);
  const where = [];
  const parameters = [];
  if (status) {
    where.push('status = ?');
    parameters.push(String(status));
  }
  if (targetType) {
    where.push('target_type = ?');
    parameters.push(String(targetType));
  }
  const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  const total = scalar(database, `SELECT COUNT(*) AS value FROM reports${clause}`, parameters);
  const items = rows(
    database,
    `SELECT id, payload FROM reports${clause} ORDER BY created_at DESC, position DESC LIMIT ? OFFSET ?`,
    [...parameters, safeLimit, safeOffset],
  ).map(row => parsePayload(row.payload, 'reports', row.id));
  return {
    items,
    total,
    limit: safeLimit,
    offset: safeOffset,
    hasMore: safeOffset + safeLimit < total,
    querySource: 'relational-sql',
  };
}

function relationalAuditLogPage(database, {
  limit = 50, offset = 0, action, targetType, maxLimit = 200,
} = {}) {
  const requestedLimit = Number(limit);
  const requestedOffset = Number(offset);
  const safeMaximum = Math.min(1000, Math.max(1, Number(maxLimit) || 200));
  const safeLimit = Math.min(
    safeMaximum,
    Math.max(1, Number.isInteger(requestedLimit) ? requestedLimit : 50),
  );
  const safeOffset = Math.max(0, Number.isInteger(requestedOffset) ? requestedOffset : 0);
  const where = [];
  const parameters = [];
  if (action) {
    where.push('action = ?');
    parameters.push(String(action));
  }
  if (targetType) {
    where.push('target_type = ?');
    parameters.push(String(targetType));
  }
  const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  const total = scalar(database, `SELECT COUNT(*) AS value FROM audits${clause}`, parameters);
  const items = rows(
    database,
    `SELECT id, payload FROM audits${clause} ORDER BY created_at DESC, position DESC LIMIT ? OFFSET ?`,
    [...parameters, safeLimit, safeOffset],
  ).map(row => parsePayload(row.payload, 'audits', row.id));
  return {
    items,
    total,
    limit: safeLimit,
    offset: safeOffset,
    hasMore: safeOffset + safeLimit < total,
    querySource: 'relational-sql',
  };
}

function relationalDeletedContentPage(database, {
  limit = 50, offset = 0, targetType, maxLimit = 200,
} = {}) {
  const tables = {
    question: 'questions',
    answer: 'answers',
    comment: 'comments',
  };
  const selected = targetType
    ? (tables[targetType] ? [[targetType, tables[targetType]]] : [])
    : Object.entries(tables);
  const requestedLimit = Number(limit);
  const requestedOffset = Number(offset);
  const safeMaximum = Math.min(1000, Math.max(1, Number(maxLimit) || 200));
  const safeLimit = Math.min(
    safeMaximum,
    Math.max(1, Number.isInteger(requestedLimit) ? requestedLimit : 50),
  );
  const safeOffset = Math.max(0, Number.isInteger(requestedOffset) ? requestedOffset : 0);
  if (!selected.length) {
    return {
      items: [], total: 0, limit: safeLimit, offset: safeOffset,
      hasMore: false, querySource: 'relational-sql',
    };
  }
  const union = selected.map(([type, table]) => (
    `SELECT '${type}' AS type, id, deleted_at, position, payload FROM ${table} WHERE deleted_at IS NOT NULL`
  )).join(' UNION ALL ');
  const total = selected.reduce((sum, [, table]) => (
    sum + scalar(database, `SELECT COUNT(*) AS value FROM ${table} WHERE deleted_at IS NOT NULL`)
  ), 0);
  const items = rows(
    database,
    `SELECT type, id, payload FROM (${union}) ORDER BY deleted_at DESC, position DESC LIMIT ? OFFSET ?`,
    [safeLimit, safeOffset],
  ).map(row => ({ type: row.type, ...parsePayload(row.payload, row.type, row.id) }));
  return {
    items,
    total,
    limit: safeLimit,
    offset: safeOffset,
    hasMore: safeOffset + safeLimit < total,
    querySource: 'relational-sql',
  };
}

function relationalNotificationsPage(database, {
  userId, limit = 50, offset = 0, maxLimit = 100,
} = {}) {
  const requestedLimit = Number(limit);
  const requestedOffset = Number(offset);
  const safeMaximum = Math.min(500, Math.max(1, Number(maxLimit) || 100));
  const safeLimit = Math.min(
    safeMaximum,
    Math.max(1, Number.isInteger(requestedLimit) ? requestedLimit : 50),
  );
  const safeOffset = Math.max(0, Number.isInteger(requestedOffset) ? requestedOffset : 0);
  const parameters = [String(userId)];
  const total = scalar(
    database,
    'SELECT COUNT(*) AS value FROM notifications WHERE to_user_id = ?',
    parameters,
  );
  const unreadCount = scalar(
    database,
    'SELECT COUNT(*) AS value FROM notifications WHERE to_user_id = ? AND is_read = 0',
    parameters,
  );
  const items = rows(
    database,
    'SELECT id, payload FROM notifications WHERE to_user_id = ? ORDER BY created_at DESC, position DESC LIMIT ? OFFSET ?',
    [...parameters, safeLimit, safeOffset],
  ).map(row => parsePayload(row.payload, 'notifications', row.id));
  return {
    items,
    total,
    unreadCount,
    limit: safeLimit,
    offset: safeOffset,
    hasMore: safeOffset + safeLimit < total,
    querySource: 'relational-sql',
  };
}

function relationalUsersPage(database, {
  limit = 20, offset = 0, role, query, maxLimit = 100,
} = {}) {
  const requestedLimit = Number(limit);
  const requestedOffset = Number(offset);
  const safeMaximum = Math.min(500, Math.max(1, Number(maxLimit) || 100));
  const safeLimit = Math.min(
    safeMaximum,
    Math.max(1, Number.isInteger(requestedLimit) ? requestedLimit : 20),
  );
  const safeOffset = Math.max(0, Number.isInteger(requestedOffset) ? requestedOffset : 0);
  const where = [];
  const parameters = [];
  if (role) {
    where.push('role = ?');
    parameters.push(String(role));
  }
  if (query) {
    where.push('(username LIKE ? OR id LIKE ?)');
    const pattern = `%${String(query).trim()}%`;
    parameters.push(pattern, pattern);
  }
  const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  const total = scalar(database, `SELECT COUNT(*) AS value FROM users${clause}`, parameters);
  const items = rows(
    database,
    `SELECT id, username, role, created_at, payload FROM users${clause} ORDER BY created_at DESC, position DESC LIMIT ? OFFSET ?`,
    [...parameters, safeLimit, safeOffset],
  ).map(row => {
    const payload = parsePayload(row.payload, 'users', row.id);
    return {
      id: row.id,
      username: row.username,
      role: row.role,
      createdAt: row.created_at,
      email: payload.email || null,
      avatar: payload.avatar || null,
      reputation: Number(payload.reputation || 0),
    };
  });
  return {
    items,
    total,
    limit: safeLimit,
    offset: safeOffset,
    hasMore: safeOffset + safeLimit < total,
    querySource: 'relational-sql',
  };
}

function createSchema(database) {
  database.run(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS schema_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT,
      position INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username);
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      position INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      author_id TEXT,
      category_id TEXT,
      created_at TEXT,
      deleted_at TEXT,
      position INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_questions_author ON questions(author_id);
    CREATE INDEX IF NOT EXISTS idx_questions_category ON questions(category_id);
    CREATE INDEX IF NOT EXISTS idx_questions_deleted ON questions(deleted_at);
    CREATE TABLE IF NOT EXISTS answers (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL,
      author_id TEXT,
      created_at TEXT,
      deleted_at TEXT,
      position INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_answers_question ON answers(question_id);
    CREATE INDEX IF NOT EXISTS idx_answers_deleted ON answers(deleted_at);
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      answer_id TEXT NOT NULL,
      author_id TEXT,
      created_at TEXT,
      deleted_at TEXT,
      position INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_comments_answer ON comments(answer_id);
    CREATE INDEX IF NOT EXISTS idx_comments_deleted ON comments(deleted_at);
    CREATE TABLE IF NOT EXISTS tags (
      question_id TEXT NOT NULL,
      name TEXT NOT NULL,
      position INTEGER NOT NULL,
      PRIMARY KEY (question_id, name)
    );
    CREATE INDEX IF NOT EXISTS idx_tags_name ON tags(name);
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      to_user_id TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT,
      position INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(to_user_id, is_read);
    CREATE TABLE IF NOT EXISTS audits (
      id TEXT PRIMARY KEY,
      action TEXT,
      actor_id TEXT,
      target_type TEXT,
      target_id TEXT,
      created_at TEXT,
      position INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audits_target ON audits(target_type, target_id);
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      reporter_id TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT,
      position INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, target_type);
    CREATE TABLE IF NOT EXISTS favorites (
      user_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      position INTEGER NOT NULL,
      payload TEXT NOT NULL,
      PRIMARY KEY (user_id, question_id)
    );
    CREATE TABLE IF NOT EXISTS question_votes (
      vote_key TEXT PRIMARY KEY,
      position INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS answer_votes (
      vote_key TEXT PRIMARY KEY,
      position INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS publish_log (
      position INTEGER PRIMARY KEY,
      user_id TEXT NOT NULL,
      content_type TEXT NOT NULL,
      created_at TEXT NOT NULL,
      payload TEXT NOT NULL
    );
  `);
  const auditColumns = new Set(
    rows(database, 'PRAGMA table_info(audits)').map(item => item.name),
  );
  if (!auditColumns.has('action')) {
    database.run('ALTER TABLE audits ADD COLUMN action TEXT');
  }
  for (const row of rows(database, 'SELECT id, payload FROM audits WHERE action IS NULL')) {
    const payload = parsePayload(row.payload, 'audits', row.id);
    database.run('UPDATE audits SET action = ? WHERE id = ?', [payload.action || null, row.id]);
  }
  database.run(
    'CREATE INDEX IF NOT EXISTS idx_audits_filter ON audits(action, target_type, created_at)',
  );
  database.run(
    'INSERT OR REPLACE INTO schema_meta (key, value) VALUES (?, ?)',
    ['schema_version', String(SCHEMA_VERSION)],
  );
}

function loadState(database) {
  const state = Object.fromEntries(COLLECTIONS.map(key => [key, []]));
  const payloadTables = [
    ['users', 'users'], ['categories', 'categories'], ['questions', 'questions'],
    ['answers', 'answers'], ['comments', 'comments'], ['notifications', 'notifications'],
    ['reports', 'reports'], ['favorites', 'favorites'], ['audits', 'auditLog'],
    ['publish_log', 'publishLog'],
  ];
  for (const [table, collection] of payloadTables) {
    state[collection] = rows(database, `SELECT rowid, payload FROM ${table} ORDER BY position`)
      .map(row => parsePayload(row.payload, table, row.rowid));
  }
  state.upvotedQuestions = rows(database, 'SELECT vote_key FROM question_votes ORDER BY position')
    .map(row => row.vote_key);
  state.upvotedAnswers = rows(database, 'SELECT vote_key FROM answer_votes ORDER BY position')
    .map(row => row.vote_key);

  const tagsByQuestion = new Map();
  for (const row of rows(database, 'SELECT question_id, name FROM tags ORDER BY question_id, position')) {
    if (!tagsByQuestion.has(row.question_id)) tagsByQuestion.set(row.question_id, []);
    tagsByQuestion.get(row.question_id).push(row.name);
  }
  for (const question of state.questions) question.tags = tagsByQuestion.get(question.id) || [];
  return state;
}

function insertPayloadRows(database, table, records, columns) {
  records.forEach((record, position) => {
    const values = columns.map(([, getter]) => getter(record));
    database.run(
      `INSERT INTO ${table} (${columns.map(([name]) => name).join(', ')}, position, payload) VALUES (${columns.map(() => '?').join(', ')}, ?, ?)`,
      [...values, position, JSON.stringify(record)],
    );
  });
}

function persistState(database, state) {
  database.run('BEGIN IMMEDIATE TRANSACTION');
  try {
    for (const table of TABLES_IN_DELETE_ORDER) database.run(`DELETE FROM ${table}`);
    insertPayloadRows(database, 'users', state.users, [
      ['id', item => item.id], ['username', item => item.username],
      ['role', item => item.role || 'user'], ['created_at', item => item.createdAt || null],
    ]);
    insertPayloadRows(database, 'categories', state.categories, [
      ['id', item => item.id], ['slug', item => item.slug],
    ]);
    insertPayloadRows(database, 'questions', state.questions, [
      ['id', item => item.id], ['author_id', item => item.authorId || null],
      ['category_id', item => item.categoryId || null], ['created_at', item => item.createdAt || null],
      ['deleted_at', item => item.deletedAt || null],
    ]);
    insertPayloadRows(database, 'answers', state.answers, [
      ['id', item => item.id], ['question_id', item => item.questionId],
      ['author_id', item => item.authorId || null], ['created_at', item => item.createdAt || null],
      ['deleted_at', item => item.deletedAt || null],
    ]);
    insertPayloadRows(database, 'comments', state.comments, [
      ['id', item => item.id], ['answer_id', item => item.answerId],
      ['author_id', item => item.authorId || null], ['created_at', item => item.createdAt || null],
      ['deleted_at', item => item.deletedAt || null],
    ]);
    state.questions.forEach(question => (question.tags || []).forEach((tag, position) => {
      database.run(
        'INSERT INTO tags (question_id, name, position) VALUES (?, ?, ?)',
        [question.id, tag, position],
      );
    }));
    insertPayloadRows(database, 'notifications', state.notifications, [
      ['id', item => item.id], ['to_user_id', item => item.toUserId],
      ['is_read', item => item.read ? 1 : 0], ['created_at', item => item.createdAt || null],
    ]);
    insertPayloadRows(database, 'audits', state.auditLog, [
      ['id', item => item.id], ['action', item => item.action || null],
      ['actor_id', item => item.actorId || null],
      ['target_type', item => item.targetType || null], ['target_id', item => item.targetId || null],
      ['created_at', item => item.createdAt || null],
    ]);
    insertPayloadRows(database, 'reports', state.reports, [
      ['id', item => item.id], ['target_type', item => item.targetType],
      ['target_id', item => item.targetId], ['reporter_id', item => item.reporterId],
      ['status', item => item.status], ['created_at', item => item.createdAt || null],
    ]);
    insertPayloadRows(database, 'favorites', state.favorites, [
      ['user_id', item => item.userId], ['question_id', item => item.questionId],
    ]);
    state.upvotedQuestions.forEach((value, position) => {
      database.run('INSERT INTO question_votes (vote_key, position) VALUES (?, ?)', [value, position]);
    });
    state.upvotedAnswers.forEach((value, position) => {
      database.run('INSERT INTO answer_votes (vote_key, position) VALUES (?, ?)', [value, position]);
    });
    insertPayloadRows(database, 'publish_log', state.publishLog, [
      ['user_id', item => item.userId], ['content_type', item => item.type],
      ['created_at', item => item.timestamp],
    ]);
    database.run('COMMIT');
  } catch (error) {
    database.run('ROLLBACK');
    throw error;
  }
}

function persistDatabaseFile(database, databaseFile) {
  const temporaryFile = `${databaseFile}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryFile, Buffer.from(database.export()));
  fs.renameSync(temporaryFile, databaseFile);
}

export async function openSqliteStateStore({ databaseFile, legacyJsonFile, defaultData }) {
  const SQL = await initSqlJs();
  fs.mkdirSync(path.dirname(databaseFile), { recursive: true });
  const databaseExists = fs.existsSync(databaseFile);
  let database;
  try {
    database = databaseExists
      ? new SQL.Database(fs.readFileSync(databaseFile))
      : new SQL.Database();
    createSchema(database);
  } catch (error) {
    throw new Error(`SQLite 数据库加载失败，已停止启动以避免覆盖原数据: ${error.message}`);
  }

  let state;
  let migratedFrom = null;
  if (databaseExists) {
    state = loadState(database);
    persistDatabaseFile(database, databaseFile);
  } else if (legacyJsonFile && fs.existsSync(legacyJsonFile)) {
    try {
      state = JSON.parse(fs.readFileSync(legacyJsonFile, 'utf8'));
      migratedFrom = legacyJsonFile;
    } catch (error) {
      throw new Error(`旧 JSON 数据加载失败，已停止启动且未创建 SQLite: ${error.message}`);
    }
  } else {
    state = clone(defaultData);
  }

  for (const key of COLLECTIONS) if (!Array.isArray(state[key])) state[key] = [];
  if (!databaseExists) {
    persistState(database, state);
    persistDatabaseFile(database, databaseFile);
  }

  return {
    state,
    info: {
      engine: 'SQLite (sql.js)',
      schemaVersion: SCHEMA_VERSION,
      databaseFile,
      migratedFrom,
      adminReadModel: 'relational-sql',
    },
    getAdminOverview() {
      return relationalAdminOverview(database);
    },
    getReportsPage(options) {
      return relationalReportsPage(database, options);
    },
    getAuditLogPage(options) {
      return relationalAuditLogPage(database, options);
    },
    getDeletedContentPage(options) {
      return relationalDeletedContentPage(database, options);
    },
    getNotificationsPage(options) {
      return relationalNotificationsPage(database, options);
    },
    getUsersPage(options) {
      return relationalUsersPage(database, options);
    },
    save(nextState) {
      persistState(database, nextState);
      persistDatabaseFile(database, databaseFile);
    },
    close() {
      database.close();
    },
  };
}
