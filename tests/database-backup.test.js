import assert from 'node:assert/strict'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

import {
  createDatabaseBackup,
  inspectDatabase,
  restoreDatabaseBackup,
  verifyDatabaseBackup,
} from '../scripts/database-backup.js'
import { openSqliteStateStore } from '../sqlite-store.js'

function temporaryDirectory(name) {
  return fs.mkdtempSync(path.join(tmpdir(), name))
}

function demonstrationState() {
  return {
    users: [{ id: 'u1', username: 'backup_admin', role: 'admin', createdAt: '2026-08-31T00:00:00Z' }],
    categories: [{ id: 'c1', slug: 'life', name: '生活' }],
    questions: [{
      id: 'q1',
      authorId: 'u1',
      categoryId: 'c1',
      title: '备份恢复演练问题',
      content: '只使用公开演示数据验证关系表、清单和恢复到新文件的边界。',
      tags: ['备份'],
      createdAt: '2026-08-31T00:00:00Z',
    }],
    answers: [],
    comments: [],
    notifications: [],
    reports: [],
    favorites: [],
    upvotedQuestions: [],
    upvotedAnswers: [],
    publishLog: [],
    auditLog: [],
  }
}

async function createDemonstrationDatabase(databaseFile) {
  const store = await openSqliteStateStore({
    databaseFile,
    legacyJsonFile: null,
    defaultData: demonstrationState(),
  })
  store.close()
}

test('backup is manifested, verified and restored to a new SQLite file', async () => {
  const directory = temporaryDirectory('fun-qa-backup-test-')
  const databaseFile = path.join(directory, 'active.sqlite')
  const backupDirectory = path.join(directory, 'backup-20260831')
  const restoredFile = path.join(directory, 'restored', 'database.sqlite')
  try {
    await createDemonstrationDatabase(databaseFile)
    const source = await inspectDatabase(databaseFile)
    const created = await createDatabaseBackup(
      databaseFile,
      backupDirectory,
      new Date('2026-08-31T08:00:00.000Z'),
    )
    assert.equal(created.manifest.created_at, '2026-08-31T08:00:00.000Z')
    assert.equal(created.manifest.source.database_basename, 'active.sqlite')
    assert.equal(created.manifest.source.sha256, source.sha256)
    assert.equal(created.manifest.source.table_counts.questions, 1)
    assert.equal('databaseFile' in created.manifest.source, false)

    const verified = await verifyDatabaseBackup(backupDirectory)
    assert.equal(verified.valid, true)
    assert.deepEqual(verified.issues, [])
    assert.equal(verified.inspection.sha256, source.sha256)

    const restored = await restoreDatabaseBackup(backupDirectory, restoredFile)
    assert.equal(restored.sha256, source.sha256)
    assert.equal(restored.tableCounts.questions, 1)
    assert.equal((await inspectDatabase(restoredFile)).sha256, source.sha256)
    await assert.rejects(
      restoreDatabaseBackup(backupDirectory, restoredFile),
      /restore output already exists/,
    )
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('verification and restore reject a backup whose database bytes changed', async () => {
  const directory = temporaryDirectory('fun-qa-tampered-backup-test-')
  const databaseFile = path.join(directory, 'active.sqlite')
  const backupDirectory = path.join(directory, 'backup')
  try {
    await createDemonstrationDatabase(databaseFile)
    await createDatabaseBackup(databaseFile, backupDirectory)
    fs.appendFileSync(path.join(backupDirectory, 'database.sqlite'), 'tampered')

    const verified = await verifyDatabaseBackup(backupDirectory)
    assert.equal(verified.valid, false)
    assert.ok(verified.issues.includes('database SHA-256 does not match manifest'))
    assert.ok(verified.issues.includes('database byte length does not match manifest'))
    await assert.rejects(
      restoreDatabaseBackup(backupDirectory, path.join(directory, 'must-not-exist.sqlite')),
      /backup verification failed/,
    )
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})
