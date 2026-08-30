import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))

function startServer(port, dataFile, extraEnv = {}) {
  return spawn(process.execPath, ['index.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      DATA_FILE: dataFile,
      JWT_SECRET: 'integration-test-secret-with-sufficient-length',
      NODE_ENV: 'test',
      ALLOW_QUICK_LOGIN: 'false',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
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
  const dataFile = join(directory, 'data.json')
  const port = 36000 + Math.floor(Math.random() * 3000)
  let server = startServer(port, dataFile)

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
    server = startServer(port, dataFile)
    await waitForHealth(port, server)

    const persisted = await request(port, `/api/questions/${questionId}`)
    assert.equal(persisted.status, 200)
    assert.equal(persisted.payload.data.title, '这是一个用于权限验收的问题')
  } finally {
    await stopServer(server)
    rmSync(directory, { recursive: true, force: true })
  }
})

test('a corrupt data file stops startup without being overwritten', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fun-qa-corrupt-test-'))
  const dataFile = join(directory, 'data.json')
  const original = '{this is intentionally invalid json'
  writeFileSync(dataFile, original, 'utf8')
  const port = 39000 + Math.floor(Math.random() * 1000)
  const server = startServer(port, dataFile)

  try {
    const exitCode = await new Promise(resolve => server.once('exit', resolve))
    assert.notEqual(exitCode, 0)
    assert.equal(readFileSync(dataFile, 'utf8'), original)
  } finally {
    await stopServer(server)
    rmSync(directory, { recursive: true, force: true })
  }
})

test('soft deletion hides cascaded content while preserving an admin audit trail', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fun-qa-soft-delete-test-'))
  const dataFile = join(directory, 'data.json')
  const port = 40000 + Math.floor(Math.random() * 1000)
  let server = startServer(port, dataFile)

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

    const deletion = await request(port, `/api/questions/${questionId}`, {
      method: 'DELETE', token: alice.payload.data.token,
    })
    assert.equal(deletion.status, 200)
    assert.equal((await request(port, `/api/questions/${questionId}`)).status, 404)
    const hiddenAnswers = await request(port, `/api/answers/by-question/${questionId}`)
    assert.deepEqual(hiddenAnswers.payload.data, [])
    const hiddenComments = await request(port, `/api/comments/by-answer/${answerId}`)
    assert.deepEqual(hiddenComments.payload.data, [])

    const persisted = JSON.parse(readFileSync(dataFile, 'utf8'))
    assert.ok(persisted.questions.find(item => item.id === questionId)?.deletedAt)
    assert.ok(persisted.answers.find(item => item.id === answerId)?.deletedAt)
    assert.ok(persisted.comments.find(item => item.id === comment.payload.data.id)?.deletedAt)
    assert.equal(persisted.auditLog.length, 3)
    const questionAudit = persisted.auditLog.find(item => item.targetId === questionId)
    assert.deepEqual(questionAudit.metadata, { cascadedAnswers: 1, cascadedComments: 1 })
    assert.deepEqual(new Set(persisted.auditLog.map(item => item.targetType)), new Set(['question', 'answer', 'comment']))

    await stopServer(server)
    server = startServer(port, dataFile, { ADMIN_USER_IDS: alice.payload.data.user.id })
    await waitForHealth(port, server)
    const audit = await request(port, '/api/admin/audit-log?targetType=question', {
      token: alice.payload.data.token,
    })
    assert.equal(audit.status, 200)
    assert.equal(audit.payload.data[0].targetId, questionId)
    const deletedContent = await request(port, '/api/admin/deleted-content?targetType=question', {
      token: alice.payload.data.token,
    })
    assert.equal(deletedContent.status, 200)
    assert.equal(deletedContent.payload.data[0].id, questionId)
  } finally {
    await stopServer(server)
    rmSync(directory, { recursive: true, force: true })
  }
})
