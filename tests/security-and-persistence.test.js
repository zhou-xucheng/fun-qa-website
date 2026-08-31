import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import initSqlJs from 'sql.js'

const SQL = await initSqlJs()

const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))

function startServer(port, databaseFile, extraEnv = {}) {
  return spawn(process.execPath, ['index.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      DB_FILE: databaseFile,
      JWT_SECRET: 'integration-test-secret-with-sufficient-length',
      NODE_ENV: 'test',
      ALLOW_QUICK_LOGIN: 'false',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function readSqlitePayloads(databaseFile, table) {
  const database = new SQL.Database(readFileSync(databaseFile))
  const statement = database.prepare(`SELECT payload FROM ${table} ORDER BY position`)
  const values = []
  try {
    while (statement.step()) values.push(JSON.parse(statement.getAsObject().payload))
  } finally {
    statement.free()
    database.close()
  }
  return values
}

function listSqliteTables(databaseFile) {
  const database = new SQL.Database(readFileSync(databaseFile))
  const result = database.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
  database.close()
  return result[0].values.map(([name]) => name)
}

async function waitForHealth(port, child) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`test server exited with ${child.exitCode}`)
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`)
      if (response.ok) return
    } catch {
      // The server is still starting.
    }
    await delay(50)
  }
  throw new Error('test server did not become ready')
}

async function stopServer(child) {
  if (child.exitCode !== null) return
  child.kill('SIGTERM')
  await new Promise(resolve => child.once('exit', resolve))
}

async function request(port, path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, payload: await response.json() }
}

test('accounts, ownership and reports remain protected and durable', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fun-qa-test-'))
  const databaseFile = join(directory, 'data.sqlite')
  const port = 36000 + Math.floor(Math.random() * 3000)
  let server = startServer(port, databaseFile)

  try {
    await waitForHealth(port, server)

    const quick = await request(port, '/api/users/quick-login', {
      method: 'POST', body: { username: 'demo-user' },
    })
    assert.equal(quick.status, 403)

    const weak = await request(port, '/api/users/register', {
      method: 'POST', body: { username: 'alice', password: 'short' },
    })
    assert.equal(weak.status, 400)

    const alice = await request(port, '/api/users/register', {
      method: 'POST', body: { username: 'alice', password: 'alice-password' },
    })
    const bob = await request(port, '/api/users/register', {
      method: 'POST', body: { username: 'bob_user', password: 'bob-password' },
    })
    assert.equal(alice.status, 201)
    assert.equal(bob.status, 201)
    assert.equal(JSON.stringify(alice.payload).includes('password'), false)

    const malicious = await request(port, '/api/questions', {
      method: 'POST', token: alice.payload.data.token,
      body: {
        title: '用于验证脚本注入拒绝的标题',
        content: '这是一段足够长的内容<script>alert(1)</script>，必须由后端拒绝。',
        categorySlug: 'life',
      },
    })
    assert.equal(malicious.status, 400)

    const question = await request(port, '/api/questions', {
      method: 'POST',
      token: alice.payload.data.token,
      body: {
        title: '这是一个用于权限验收的问题',
        content: '这里是足够长并且符合规则的测试内容，用于验证创建和权限边界。',
        categorySlug: 'life',
      },
    })
    assert.equal(question.status, 200)
    const questionId = question.payload.data.id

    const forbiddenDelete = await request(port, `/api/questions/${questionId}`, {
      method: 'DELETE', token: bob.payload.data.token,
    })
    assert.equal(forbiddenDelete.status, 403)

    const report = await request(port, `/api/questions/${questionId}/report`, {
      method: 'POST', token: bob.payload.data.token, body: { reason: '内容疑似不符合社区规则，请人工复核' },
    })
    const duplicateReport = await request(port, `/api/questions/${questionId}/report`, {
      method: 'POST', token: bob.payload.data.token, body: { reason: '再次提交同一举报' },
    })
    assert.equal(report.status, 200)
    assert.equal(duplicateReport.status, 409)

    await stopServer(server)
    server = startServer(port, databaseFile)
    await waitForHealth(port, server)

    const persisted = await request(port, `/api/questions/${questionId}`)
    assert.equal(persisted.status, 200)
    assert.equal(persisted.payload.data.title, '这是一个用于权限验收的问题')
    const tables = listSqliteTables(databaseFile)
    for (const table of ['users', 'questions', 'answers', 'comments', 'tags', 'notifications', 'audits']) {
      assert.ok(tables.includes(table), `missing relational table ${table}`)
    }
  } finally {
    await stopServer(server)
    rmSync(directory, { recursive: true, force: true })
  }
})

test('API emits security headers and throttles repeated authentication attempts', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fun-qa-rate-limit-test-'))
  const databaseFile = join(directory, 'data.sqlite')
  const port = 36500 + Math.floor(Math.random() * 400)
  const server = startServer(port, databaseFile, {
    RATE_LIMIT_MAX: '100',
    AUTH_RATE_LIMIT_MAX: '2',
    RATE_LIMIT_WINDOW_MS: '60000',
  })

  try {
    await waitForHealth(port, server)
    const health = await fetch(`http://127.0.0.1:${port}/api/health`)
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(health.headers.get('x-frame-options'), 'DENY')
    assert.match(health.headers.get('content-security-policy'), /default-src 'none'/)
    assert.equal(health.headers.get('referrer-policy'), 'no-referrer')

    const attempts = []
    for (let index = 0; index < 3; index += 1) {
      attempts.push(await fetch(`http://127.0.0.1:${port}/api/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'missing_user', password: 'wrong-password' }),
      }))
    }
    assert.notEqual(attempts[0].status, 429)
    assert.notEqual(attempts[1].status, 429)
    assert.equal(attempts[2].status, 429)
    assert.equal(attempts[2].headers.get('ratelimit-limit'), '2')
    assert.equal(attempts[2].headers.get('ratelimit-remaining'), '0')
    assert.ok(Number(attempts[2].headers.get('retry-after')) > 0)
    assert.equal((await attempts[2].json()).success, false)
  } finally {
    await stopServer(server)
    rmSync(directory, { recursive: true, force: true })
  }
})

test('question answer comment and notification read state survive a restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fun-qa-main-flow-test-'))
  const databaseFile = join(directory, 'data.sqlite')
  const port = 37000 + Math.floor(Math.random() * 1000)
  let server = startServer(port, databaseFile)

  try {
    await waitForHealth(port, server)
    const alice = await request(port, '/api/users/register', {
      method: 'POST', body: { username: 'flow_alice', password: 'alice-password' },
    })
    const bob = await request(port, '/api/users/register', {
      method: 'POST', body: { username: 'flow_bob', password: 'bob-password' },
    })
    assert.equal(alice.status, 201)
    assert.equal(bob.status, 201)

    const question = await request(port, '/api/questions', {
      method: 'POST', token: alice.payload.data.token,
      body: {
        title: '验证问答评论通知主链是否持久化',
        content: '这是一段足够长的集成测试内容，用于验证完整业务主链和服务重启后的读取结果。',
        categorySlug: 'life',
      },
    })
    assert.equal(question.status, 200)
    const questionId = question.payload.data.id

    const answer = await request(port, '/api/answers', {
      method: 'POST', token: bob.payload.data.token,
      body: { questionId, content: '这是一条由另一位用户发布的回答，用于触发问题作者的通知。' },
    })
    assert.equal(answer.status, 200)
    const answerId = answer.payload.data.id

    const aliceNotifications = await request(port, '/api/notifications', {
      token: alice.payload.data.token,
    })
    assert.equal(aliceNotifications.status, 200)
    assert.equal(aliceNotifications.payload.data.unreadCount, 1)
    assert.equal(aliceNotifications.payload.data.list[0].type, 'answer')
    assert.equal(aliceNotifications.payload.data.list[0].read, false)

    const selfNotification = await request(port, '/api/notifications', {
      method: 'POST', token: alice.payload.data.token,
      body: { type: 'system', message: '用于固定关系型通知分页边界。' },
    })
    assert.equal(selfNotification.status, 200)
    const firstNotificationPage = await request(port, '/api/notifications?limit=1&offset=0', {
      token: alice.payload.data.token,
    })
    const secondNotificationPage = await request(port, '/api/notifications?limit=1&offset=1', {
      token: alice.payload.data.token,
    })
    assert.deepEqual(firstNotificationPage.payload.meta, {
      total: 2,
      limit: 1,
      offset: 0,
      hasMore: true,
      querySource: 'relational-sql',
    })
    assert.equal(firstNotificationPage.payload.data.unreadCount, 2)
    assert.equal(secondNotificationPage.payload.meta.offset, 1)
    assert.notEqual(
      firstNotificationPage.payload.data.list[0].id,
      secondNotificationPage.payload.data.list[0].id,
    )

    const comment = await request(port, '/api/comments', {
      method: 'POST', token: alice.payload.data.token,
      body: { answerId, content: '这是一条由问题作者发布的评论，用于触发回答作者通知。' },
    })
    assert.equal(comment.status, 200)
    const commentId = comment.payload.data.id

    const bobNotifications = await request(port, '/api/notifications', {
      token: bob.payload.data.token,
    })
    assert.equal(bobNotifications.status, 200)
    assert.equal(bobNotifications.payload.data.unreadCount, 1)
    assert.equal(bobNotifications.payload.data.list[0].type, 'comment')
    assert.equal(bobNotifications.payload.data.list[0].read, false)

    const markRead = await request(port, '/api/notifications/read-all', {
      method: 'POST', token: alice.payload.data.token,
    })
    assert.equal(markRead.status, 200)
    assert.equal((await request(port, '/api/notifications/unread', {
      token: alice.payload.data.token,
    })).payload.data.unreadCount, 0)

    await stopServer(server)
    server = startServer(port, databaseFile)
    await waitForHealth(port, server)

    const persistedQuestion = await request(port, `/api/questions/${questionId}`)
    const persistedAnswers = await request(port, `/api/answers/by-question/${questionId}`)
    const persistedComments = await request(port, `/api/comments/by-answer/${answerId}`)
    assert.equal(persistedQuestion.status, 200)
    assert.equal(persistedAnswers.payload.data.some(item => item.id === answerId), true)
    assert.equal(persistedComments.payload.data.some(item => item.id === commentId), true)

    const persistedAliceNotifications = await request(port, '/api/notifications', {
      token: alice.payload.data.token,
    })
    const persistedBobNotifications = await request(port, '/api/notifications', {
      token: bob.payload.data.token,
    })
    assert.equal(persistedAliceNotifications.payload.data.unreadCount, 0)
    assert.equal(persistedAliceNotifications.payload.data.list[0].read, true)
    assert.equal(persistedBobNotifications.payload.data.unreadCount, 1)
    assert.equal(persistedBobNotifications.payload.data.list[0].read, false)

    const storedNotifications = readSqlitePayloads(databaseFile, 'notifications')
    assert.equal(storedNotifications.length, 3)
    assert.equal(storedNotifications.find(item => item.toUserId === alice.payload.data.user.id).read, true)
    assert.equal(storedNotifications.find(item => item.toUserId === bob.payload.data.user.id).read, false)
  } finally {
    await stopServer(server)
    rmSync(directory, { recursive: true, force: true })
  }
})

test('legacy JSON is imported once into relational SQLite tables', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fun-qa-migration-test-'))
  const databaseFile = join(directory, 'data.sqlite')
  const legacyFile = join(directory, 'legacy.json')
  const port = 35000 + Math.floor(Math.random() * 800)
  const legacyState = {
    users: [{ id: 'legacy-user', username: '旧数据用户', password: '', role: 'admin' }],
    categories: [{ id: 'legacy-category', name: '旧分类', slug: 'legacy', order: 1 }],
    questions: [{
      id: 'legacy-question', title: '从 JSON 迁移的问题', content: '迁移内容',
      authorId: 'legacy-user', categoryId: 'legacy-category', tags: ['迁移'], createdAt: '2026-08-31T00:00:00Z',
    }],
    answers: [], comments: [], notifications: [], favorites: [], upvotedQuestions: [],
    upvotedAnswers: [], reports: [], publishLog: [], auditLog: [],
  }
  writeFileSync(legacyFile, JSON.stringify(legacyState), 'utf8')
  let server = startServer(port, databaseFile, { LEGACY_DATA_FILE: legacyFile })

  try {
    await waitForHealth(port, server)
    const health = await request(port, '/api/health')
    assert.equal(health.payload.dataStore.migratedFromLegacyJson, true)
    assert.equal((await request(port, '/api/questions/legacy-question')).status, 200)
    assert.ok(listSqliteTables(databaseFile).includes('tags'))
    assert.equal(readSqlitePayloads(databaseFile, 'questions')[0].title, '从 JSON 迁移的问题')

    await stopServer(server)
    writeFileSync(legacyFile, '{now invalid on purpose', 'utf8')
    server = startServer(port, databaseFile, { LEGACY_DATA_FILE: legacyFile })
    await waitForHealth(port, server)
    assert.equal((await request(port, '/api/questions/legacy-question')).status, 200)
  } finally {
    await stopServer(server)
    rmSync(directory, { recursive: true, force: true })
  }
})

test('a corrupt SQLite file stops startup without being overwritten', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fun-qa-corrupt-test-'))
  const databaseFile = join(directory, 'data.sqlite')
  const original = 'this is intentionally not a sqlite database'
  writeFileSync(databaseFile, original, 'utf8')
  const port = 39000 + Math.floor(Math.random() * 1000)
  const server = startServer(port, databaseFile)

  try {
    const exitCode = await new Promise(resolve => server.once('exit', resolve))
    assert.notEqual(exitCode, 0)
    assert.equal(readFileSync(databaseFile, 'utf8'), original)
  } finally {
    await stopServer(server)
    rmSync(directory, { recursive: true, force: true })
  }
})

test('schema v1 audit rows gain a relational action column without losing payloads', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fun-qa-schema-v1-test-'))
  const databaseFile = join(directory, 'data.sqlite')
  const database = new SQL.Database()
  database.run(`
    CREATE TABLE schema_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    INSERT INTO schema_meta (key, value) VALUES ('schema_version', '1');
    CREATE TABLE audits (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      target_type TEXT,
      target_id TEXT,
      created_at TEXT,
      position INTEGER NOT NULL,
      payload TEXT NOT NULL
    );
  `)
  const legacyAudit = {
    id: 'audit-legacy', action: 'content.deleted', actorId: 'u1',
    targetType: 'question', targetId: 'q1', createdAt: '2026-08-30T00:00:00.000Z',
  }
  database.run(
    'INSERT INTO audits (id, actor_id, target_type, target_id, created_at, position, payload) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['audit-legacy', 'u1', 'question', 'q1', legacyAudit.createdAt, 0, JSON.stringify(legacyAudit)],
  )
  writeFileSync(databaseFile, Buffer.from(database.export()))
  database.close()

  const port = 39500 + Math.floor(Math.random() * 300)
  const server = startServer(port, databaseFile)
  try {
    await waitForHealth(port, server)
    await stopServer(server)
    const migrated = new SQL.Database(readFileSync(databaseFile))
    const columns = migrated.exec('PRAGMA table_info(audits)')[0].values.map(row => row[1])
    assert.ok(columns.includes('action'))
    const result = migrated.exec("SELECT action, payload FROM audits WHERE id = 'audit-legacy'")[0]
    assert.equal(result.values[0][0], 'content.deleted')
    assert.deepEqual(JSON.parse(result.values[0][1]), legacyAudit)
    const version = migrated.exec("SELECT value FROM schema_meta WHERE key = 'schema_version'")[0]
    assert.equal(version.values[0][0], '2')
    migrated.close()
  } finally {
    await stopServer(server)
    rmSync(directory, { recursive: true, force: true })
  }
})

test('soft deletion hides cascaded content while preserving an admin audit trail', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fun-qa-soft-delete-test-'))
  const databaseFile = join(directory, 'data.sqlite')
  const port = 40000 + Math.floor(Math.random() * 1000)
  let server = startServer(port, databaseFile)

  try {
    await waitForHealth(port, server)
    const alice = await request(port, '/api/users/register', {
      method: 'POST', body: { username: 'audit_alice', password: 'alice-password' },
    })
    const bob = await request(port, '/api/users/register', {
      method: 'POST', body: { username: 'audit_bob', password: 'bob-password' },
    })
    assert.equal(alice.status, 201)
    assert.equal(bob.status, 201)

    const question = await request(port, '/api/questions', {
      method: 'POST', token: alice.payload.data.token,
      body: {
        title: '需要验证软删除追溯的问题',
        content: '这是一段足够长的内容，用来验证问题、回答和评论的级联软删除行为。',
        categorySlug: 'life',
      },
    })
    const questionId = question.payload.data.id
    const answer = await request(port, '/api/answers', {
      method: 'POST', token: bob.payload.data.token,
      body: { questionId, content: '这是一条用于软删除级联测试且长度足够的回答内容。' },
    })
    assert.equal(answer.status, 200)
    const answerId = answer.payload.data.id
    const comment = await request(port, '/api/comments', {
      method: 'POST', token: alice.payload.data.token,
      body: { answerId, content: '用于级联测试的评论内容足够长' },
    })
    assert.equal(comment.status, 200)
    const moderationReport = await request(port, `/api/questions/${questionId}/report`, {
      method: 'POST', token: bob.payload.data.token,
      body: { reason: '用于验证管理员举报处理队列和审计记录' },
    })
    assert.equal(moderationReport.status, 200)

    const secondQuestion = await request(port, '/api/questions', {
      method: 'POST', token: alice.payload.data.token,
      body: {
        title: '单独验证回答和评论删除的问题',
        content: '这也是一段足够长的测试内容，用于分别验证评论和回答的软删除路径。',
        categorySlug: 'life',
      },
    })
    const secondAnswer = await request(port, '/api/answers', {
      method: 'POST', token: bob.payload.data.token,
      body: {
        questionId: secondQuestion.payload.data.id,
        content: '这是一条用于分别验证回答删除路径且长度足够的回答内容。',
      },
    })
    const secondReport = await request(port, `/api/answers/${secondAnswer.payload.data.id}/report`, {
      method: 'POST', token: alice.payload.data.token,
      body: { reason: '用于验证举报队列按内容类型筛选和分页元数据' },
    })
    assert.equal(secondReport.status, 200)
    const secondComment = await request(port, '/api/comments', {
      method: 'POST', token: alice.payload.data.token,
      body: { answerId: secondAnswer.payload.data.id, content: '这是一条用于单独删除验证的评论内容' },
    })
    assert.equal((await request(port, `/api/comments/${secondComment.payload.data.id}`, {
      method: 'DELETE', token: alice.payload.data.token,
    })).status, 200)
    assert.equal((await request(port, `/api/answers/${secondAnswer.payload.data.id}`, {
      method: 'DELETE', token: bob.payload.data.token,
    })).status, 200)

    const forbiddenAudit = await request(port, '/api/admin/audit-log', {
      token: bob.payload.data.token,
    })
    assert.equal(forbiddenAudit.status, 403)
    const forbiddenAuditExport = await request(port, '/api/admin/audit-log/export', {
      token: bob.payload.data.token,
    })
    assert.equal(forbiddenAuditExport.status, 403)

    const deletion = await request(port, `/api/questions/${questionId}`, {
      method: 'DELETE', token: alice.payload.data.token,
    })
    assert.equal(deletion.status, 200)
    assert.equal((await request(port, `/api/questions/${questionId}`)).status, 404)
    const hiddenAnswers = await request(port, `/api/answers/by-question/${questionId}`)
    assert.deepEqual(hiddenAnswers.payload.data, [])
    const hiddenComments = await request(port, `/api/comments/by-answer/${answerId}`)
    assert.deepEqual(hiddenComments.payload.data, [])

    const persistedQuestions = readSqlitePayloads(databaseFile, 'questions')
    const persistedAnswers = readSqlitePayloads(databaseFile, 'answers')
    const persistedComments = readSqlitePayloads(databaseFile, 'comments')
    const persistedAudits = readSqlitePayloads(databaseFile, 'audits')
    assert.ok(persistedQuestions.find(item => item.id === questionId)?.deletedAt)
    assert.ok(persistedAnswers.find(item => item.id === answerId)?.deletedAt)
    assert.ok(persistedComments.find(item => item.id === comment.payload.data.id)?.deletedAt)
    assert.equal(persistedAudits.length, 3)
    const questionAudit = persistedAudits.find(item => item.targetId === questionId)
    assert.deepEqual(questionAudit.metadata, { cascadedAnswers: 1, cascadedComments: 1 })
    assert.deepEqual(new Set(persistedAudits.map(item => item.targetType)), new Set(['question', 'answer', 'comment']))

    await stopServer(server)
    server = startServer(port, databaseFile, { ADMIN_USER_IDS: alice.payload.data.user.id })
    await waitForHealth(port, server)
    const overview = await request(port, '/api/admin/overview', { token: alice.payload.data.token })
    assert.equal(overview.status, 200)
    assert.equal(overview.payload.data.storage.engine, 'SQLite (sql.js)')
    assert.equal(overview.payload.data.storage.schemaVersion, 2)
    assert.equal(overview.payload.data.storage.adminReadModel, 'relational-sql')
    assert.equal(overview.payload.data.querySource, 'relational-sql')
    assert.equal(overview.payload.data.pendingReports, 2)
    const firstUserPage = await request(port, '/api/admin/users?limit=1&offset=0', {
      token: alice.payload.data.token,
    })
    assert.equal(firstUserPage.status, 200)
    assert.equal(firstUserPage.payload.data.length, 1)
    assert.equal('passwordHash' in firstUserPage.payload.data[0], false)
    assert.equal('password' in firstUserPage.payload.data[0], false)
    assert.deepEqual(firstUserPage.payload.meta, {
      total: overview.payload.data.users,
      limit: 1,
      offset: 0,
      hasMore: true,
      querySource: 'relational-sql',
    })
    const filteredUsers = await request(port, '/api/admin/users?role=user&q=audit_bob', {
      token: alice.payload.data.token,
    })
    assert.equal(filteredUsers.status, 200)
    assert.equal(filteredUsers.payload.data.length, 1)
    assert.equal(filteredUsers.payload.data[0].id, bob.payload.data.user.id)
    assert.equal(filteredUsers.payload.data[0].role, 'user')
    const firstReportPage = await request(port, '/api/admin/reports?status=pending&limit=1&offset=0', {
      token: alice.payload.data.token,
    })
    assert.equal(firstReportPage.status, 200)
    assert.equal(firstReportPage.payload.data.length, 1)
    assert.deepEqual(firstReportPage.payload.meta, {
      total: 2,
      limit: 1,
      offset: 0,
      hasMore: true,
      querySource: 'relational-sql',
    })
    const secondReportPage = await request(port, '/api/admin/reports?status=pending&limit=1&offset=1', {
      token: alice.payload.data.token,
    })
    assert.equal(secondReportPage.status, 200)
    assert.equal(secondReportPage.payload.data.length, 1)
    assert.deepEqual(secondReportPage.payload.meta, {
      total: 2,
      limit: 1,
      offset: 1,
      hasMore: false,
      querySource: 'relational-sql',
    })
    assert.notEqual(firstReportPage.payload.data[0].id, secondReportPage.payload.data[0].id)
    const pendingReports = await request(port, '/api/admin/reports?status=pending&targetType=question', {
      token: alice.payload.data.token,
    })
    assert.equal(pendingReports.status, 200)
    assert.equal(pendingReports.payload.data.length, 1)
    assert.equal(pendingReports.payload.meta.total, 1)
    const reportId = pendingReports.payload.data[0].id
    const missingResolutionNote = await request(port, `/api/admin/reports/${reportId}`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: { status: 'resolved', note: '', expectedStatus: 'pending' },
    })
    assert.equal(missingResolutionNote.status, 400)
    const missingReportPrecondition = await request(port, `/api/admin/reports/${reportId}`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: { status: 'resolved', note: '集成测试人工复核' },
    })
    assert.equal(missingReportPrecondition.status, 428)
    const resolvedReport = await request(port, `/api/admin/reports/${reportId}`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: { status: 'resolved', note: '=2+2 集成测试人工复核', expectedStatus: 'pending' },
    })
    assert.equal(resolvedReport.status, 200)
    assert.equal(resolvedReport.payload.data.status, 'resolved')
    const staleResolution = await request(port, `/api/admin/reports/${reportId}`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: { status: 'dismissed', note: '不得覆盖已有处理结论', expectedStatus: 'pending' },
    })
    assert.equal(staleResolution.status, 409)
    const audit = await request(port, '/api/admin/audit-log?targetType=question', {
      token: alice.payload.data.token,
    })
    assert.equal(audit.status, 200)
    assert.equal(audit.payload.meta.querySource, 'relational-sql')
    assert.equal(audit.payload.data[0].targetId, questionId)
    assert.equal(audit.payload.data[0].reason, '=2+2 集成测试人工复核')
    assert.deepEqual(audit.payload.data[0].metadata, {
      reportId,
      beforeStatus: 'pending',
      afterStatus: 'resolved',
    })
    const filteredAudit = await request(
      port,
      '/api/admin/audit-log?action=report.resolved&targetType=question',
      { token: alice.payload.data.token },
    )
    assert.equal(filteredAudit.status, 200)
    assert.equal(filteredAudit.payload.data.length, 1)
    assert.equal(filteredAudit.payload.data[0].action, 'report.resolved')
    assert.equal(filteredAudit.payload.data[0].targetType, 'question')
    assert.equal(filteredAudit.payload.meta.querySource, 'relational-sql')
    const pagedAudit = await request(
      port,
      '/api/admin/audit-log?targetType=question&limit=1&offset=1',
      { token: alice.payload.data.token },
    )
    assert.equal(pagedAudit.status, 200)
    assert.equal(pagedAudit.payload.data.length, 1)
    assert.equal(pagedAudit.payload.meta.limit, 1)
    assert.equal(pagedAudit.payload.meta.offset, 1)
    assert.equal(pagedAudit.payload.meta.querySource, 'relational-sql')
    assert.ok(pagedAudit.payload.meta.total >= 2)
    assert.equal(
      pagedAudit.payload.meta.hasMore,
      pagedAudit.payload.meta.total > pagedAudit.payload.meta.offset + pagedAudit.payload.meta.limit,
    )
    const exportResponse = await fetch(
      `http://127.0.0.1:${port}/api/admin/audit-log/export?targetType=question&limit=1`,
      { headers: { Authorization: `Bearer ${alice.payload.data.token}` } },
    )
    const exportBytes = new Uint8Array(await exportResponse.arrayBuffer())
    const exportText = new TextDecoder().decode(exportBytes)
    assert.equal(exportResponse.status, 200)
    assert.match(exportResponse.headers.get('content-type'), /^text\/csv/)
    assert.match(exportResponse.headers.get('content-disposition'), /^attachment; filename="audit-log-/)
    assert.equal(exportResponse.headers.get('x-audit-exported'), '1')
    assert.ok(Number(exportResponse.headers.get('x-audit-total')) >= 2)
    assert.equal(exportResponse.headers.get('x-audit-truncated'), 'true')
    assert.equal(
      exportResponse.headers.get('x-audit-export-sha256'),
      createHash('sha256').update(exportBytes).digest('hex'),
    )
    assert.match(exportResponse.headers.get('x-audit-export-event-id'), /^audit-/)
    assert.deepEqual([...exportBytes.slice(0, 3)], [0xef, 0xbb, 0xbf])
    assert.match(exportText, /"reason","metadata_json"/)
    assert.match(exportText, /"'=2\+2 集成测试人工复核"/)
    const exportAudits = await request(port, '/api/admin/audit-log?action=audit.exported', {
      token: alice.payload.data.token,
    })
    assert.equal(exportAudits.status, 200)
    assert.equal(exportAudits.payload.data.length, 1)
    assert.equal(exportAudits.payload.data[0].targetType, 'audit_log')
    assert.equal(exportAudits.payload.data[0].metadata.exported, 1)
    assert.equal(exportAudits.payload.data[0].metadata.truncated, true)
    assert.equal(
      exportAudits.payload.data[0].metadata.sha256,
      exportResponse.headers.get('x-audit-export-sha256'),
    )
    const deletedContent = await request(port, '/api/admin/deleted-content?targetType=question', {
      token: alice.payload.data.token,
    })
    assert.equal(deletedContent.status, 200)
    assert.equal(deletedContent.payload.data[0].id, questionId)
    assert.deepEqual(deletedContent.payload.meta, {
      total: 1,
      limit: 50,
      offset: 0,
      hasMore: false,
      querySource: 'relational-sql',
    })
    const firstDeletedPage = await request(port, '/api/admin/deleted-content?limit=1&offset=0', {
      token: alice.payload.data.token,
    })
    const secondDeletedPage = await request(port, '/api/admin/deleted-content?limit=1&offset=1', {
      token: alice.payload.data.token,
    })
    assert.ok(firstDeletedPage.payload.meta.total >= 3)
    assert.equal(firstDeletedPage.payload.meta.hasMore, true)
    assert.equal(firstDeletedPage.payload.meta.querySource, 'relational-sql')
    assert.equal(secondDeletedPage.payload.meta.offset, 1)
    assert.notDeepEqual(firstDeletedPage.payload.data[0], secondDeletedPage.payload.data[0])
    const restored = await request(port, `/api/admin/deleted-content/question/${questionId}/restore`, {
      method: 'POST', token: alice.payload.data.token,
    })
    assert.equal(restored.status, 200)
    assert.deepEqual(
      new Set(restored.payload.data.restored.map(item => item.type)),
      new Set(['question', 'answer', 'comment']),
    )
    assert.equal((await request(port, `/api/questions/${questionId}`)).status, 200)
    assert.equal((await request(port, `/api/answers/by-question/${questionId}`)).payload.data.length, 1)
    assert.equal((await request(port, `/api/comments/by-answer/${answerId}`)).payload.data.length, 1)
    const forbiddenContentRead = await request(port, `/api/admin/content/question/${questionId}`, {
      token: bob.payload.data.token,
    })
    assert.equal(forbiddenContentRead.status, 403)
    const editableContent = await request(port, `/api/admin/content/question/${questionId}`, {
      token: alice.payload.data.token,
    })
    assert.equal(editableContent.status, 200)
    assert.equal(editableContent.payload.data.id, questionId)
    assert.equal(typeof editableContent.payload.data.content, 'string')
    const missingReason = await request(port, `/api/admin/content/question/${questionId}`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: { title: '缺少修订理由的标题', expectedRevision: editableContent.payload.data.revision },
    })
    assert.equal(missingReason.status, 400)
    const missingRevision = await request(port, `/api/admin/content/question/${questionId}`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: { title: '缺少内容版本', reason: '集成测试修订' },
    })
    assert.equal(missingRevision.status, 428)
    const edited = await request(port, `/api/admin/content/question/${questionId}`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: {
        title: '管理员修订后的可追溯标题',
        reason: '集成测试修订',
        expectedRevision: editableContent.payload.data.revision,
      },
    })
    assert.equal(edited.status, 200)
    assert.deepEqual(edited.payload.data.changedFields, ['title'])
    const staleEdit = await request(port, `/api/admin/content/question/${questionId}`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: {
        title: '不得覆盖新版本的旧草稿',
        reason: '模拟并发覆盖',
        expectedRevision: editableContent.payload.data.revision,
      },
    })
    assert.equal(staleEdit.status, 409)
    assert.equal((await request(port, `/api/questions/${questionId}`)).payload.data.title, '管理员修订后的可追溯标题')
    const editAudits = await request(port, '/api/admin/audit-log?action=content.admin_edit', {
      token: alice.payload.data.token,
    })
    assert.equal(editAudits.payload.data[0].reason, '集成测试修订')
    assert.deepEqual(editAudits.payload.data[0].metadata.changedFields, ['title'])
    assert.equal(editAudits.payload.data[0].metadata.beforeRevision, editableContent.payload.data.revision)
    assert.equal(editAudits.payload.data[0].metadata.afterRevision, edited.payload.data.revision)

    const missingRolePrecondition = await request(port, `/api/admin/users/${bob.payload.data.user.id}/role`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: { role: 'admin', reason: '集成测试授权' },
    })
    assert.equal(missingRolePrecondition.status, 428)
    const shortRoleReason = await request(port, `/api/admin/users/${bob.payload.data.user.id}/role`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: { role: 'admin', expectedRole: 'user', reason: '短' },
    })
    assert.equal(shortRoleReason.status, 400)
    const promoted = await request(port, `/api/admin/users/${bob.payload.data.user.id}/role`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: { role: 'admin', expectedRole: 'user', reason: '集成测试授权管理员' },
    })
    assert.equal(promoted.status, 200)
    assert.equal(promoted.payload.data.user.role, 'admin')
    assert.match(promoted.payload.data.auditId, /^audit-/)
    const staleRoleChange = await request(port, `/api/admin/users/${bob.payload.data.user.id}/role`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: { role: 'admin', expectedRole: 'user', reason: '模拟并发角色覆盖' },
    })
    assert.equal(staleRoleChange.status, 409)
    assert.equal(staleRoleChange.payload.currentRole, 'admin')
    const selfRoleChange = await request(port, `/api/admin/users/${alice.payload.data.user.id}/role`, {
      method: 'PATCH', token: alice.payload.data.token,
      body: { role: 'user', expectedRole: 'admin', reason: '不得修改当前管理员' },
    })
    assert.equal(selfRoleChange.status, 409)
    const roleAudits = await request(port, '/api/admin/audit-log?action=user.role_changed&targetType=user', {
      token: alice.payload.data.token,
    })
    assert.equal(roleAudits.status, 200)
    assert.equal(roleAudits.payload.data.length, 1)
    assert.equal(roleAudits.payload.data[0].targetId, bob.payload.data.user.id)
    assert.equal(roleAudits.payload.data[0].reason, '集成测试授权管理员')
    assert.deepEqual(roleAudits.payload.data[0].metadata, {
      beforeRole: 'user',
      afterRole: 'admin',
    })

    await stopServer(server)
    server = startServer(port, databaseFile, { ADMIN_USER_IDS: alice.payload.data.user.id })
    await waitForHealth(port, server)
    const persistedAdminAccess = await request(port, '/api/admin/overview', {
      token: bob.payload.data.token,
    })
    assert.equal(persistedAdminAccess.status, 200)
    assert.equal(
      readSqlitePayloads(databaseFile, 'users').find(item => item.id === bob.payload.data.user.id).role,
      'admin',
    )
  } finally {
    await stopServer(server)
    rmSync(directory, { recursive: true, force: true })
  }
})
