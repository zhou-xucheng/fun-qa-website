import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))

function startServer(port, dataFile) {
  return spawn(process.execPath, ['index.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      DATA_FILE: dataFile,
      JWT_SECRET: 'integration-test-secret-with-sufficient-length',
      NODE_ENV: 'test',
      ALLOW_QUICK_LOGIN: 'false',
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
