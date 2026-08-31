#!/usr/bin/env node

import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import initSqlJs from 'sql.js'

const BACKUP_FORMAT = 'fun-qa-sqlite-backup'
const BACKUP_FORMAT_VERSION = 1
const DATABASE_FILENAME = 'database.sqlite'
const MANIFEST_FILENAME = 'manifest.json'
const SQL_PROMISE = initSqlJs()

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

function queryRows(database, sql, parameters = []) {
  const statement = database.prepare(sql)
  const values = []
  try {
    if (parameters.length) statement.bind(parameters)
    while (statement.step()) values.push(statement.getAsObject())
  } finally {
    statement.free()
  }
  return values
}

function quoteIdentifier(value) {
  return `"${String(value).replaceAll('"', '""')}"`
}

export async function inspectDatabase(databaseFile) {
  const bytes = fs.readFileSync(databaseFile)
  const SQL = await SQL_PROMISE
  const database = new SQL.Database(bytes)
  try {
    const integrity = queryRows(database, 'PRAGMA integrity_check').map(row => String(row.integrity_check))
    const tables = queryRows(
      database,
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    ).map(row => String(row.name))
    const tableCounts = Object.fromEntries(tables.map(table => {
      const [{ count }] = queryRows(database, `SELECT COUNT(*) AS count FROM ${quoteIdentifier(table)}`)
      return [table, Number(count)]
    }))
    const schemaRow = tables.includes('schema_meta')
      ? queryRows(database, 'SELECT value FROM schema_meta WHERE key = ?', ['schema_version'])[0]
      : null
    return {
      byteLength: bytes.byteLength,
      sha256: sha256(bytes),
      integrity,
      schemaVersion: schemaRow?.value ?? null,
      tableCounts,
    }
  } finally {
    database.close()
  }
}

function assertHealthy(inspection, label) {
  if (inspection.integrity.length !== 1 || inspection.integrity[0] !== 'ok') {
    throw new Error(`${label} SQLite integrity_check failed: ${inspection.integrity.join(', ') || 'no result'}`)
  }
}

function manifestFor(sourceFile, inspection, now) {
  return {
    format: BACKUP_FORMAT,
    format_version: BACKUP_FORMAT_VERSION,
    created_at: now.toISOString(),
    database_file: DATABASE_FILENAME,
    source: {
      database_basename: path.basename(sourceFile),
      byte_length: inspection.byteLength,
      sha256: inspection.sha256,
      schema_version: inspection.schemaVersion,
      table_counts: inspection.tableCounts,
    },
    evidence_boundary: (
      'This manifest proves only the copied SQLite bytes, integrity result, schema version and row counts. '
      + 'It does not prove off-site retention, encryption, production recovery time, multi-instance safety or legal compliance.'
    ),
  }
}

export async function createDatabaseBackup(databaseFile, outputDirectory, now = new Date()) {
  const source = path.resolve(databaseFile)
  const output = path.resolve(outputDirectory)
  if (!fs.existsSync(source)) throw new Error(`database does not exist: ${source}`)
  if (fs.existsSync(output)) throw new Error(`backup output already exists: ${output}`)
  const sourceInspection = await inspectDatabase(source)
  assertHealthy(sourceInspection, 'source')

  fs.mkdirSync(path.dirname(output), { recursive: true })
  const staging = path.join(path.dirname(output), `.${path.basename(output)}.${process.pid}.${randomUUID()}.tmp`)
  try {
    fs.mkdirSync(staging)
    fs.copyFileSync(source, path.join(staging, DATABASE_FILENAME), fs.constants.COPYFILE_EXCL)
    const copiedInspection = await inspectDatabase(path.join(staging, DATABASE_FILENAME))
    assertHealthy(copiedInspection, 'backup copy')
    if (copiedInspection.sha256 !== sourceInspection.sha256) {
      throw new Error('backup copy SHA-256 does not match the source database')
    }
    const manifest = manifestFor(source, copiedInspection, now)
    fs.writeFileSync(
      path.join(staging, MANIFEST_FILENAME),
      `${JSON.stringify(manifest, null, 2)}\n`,
      { encoding: 'utf8', flag: 'wx' },
    )
    fs.renameSync(staging, output)
    return { directory: output, manifest }
  } catch (error) {
    fs.rmSync(staging, { recursive: true, force: true })
    throw error
  }
}

export async function verifyDatabaseBackup(backupDirectory) {
  const directory = path.resolve(backupDirectory)
  const issues = []
  const expectedFiles = [DATABASE_FILENAME, MANIFEST_FILENAME]
  if (!fs.existsSync(directory) || !fs.statSync(directory).isDirectory()) {
    return { valid: false, directory, issues: ['backup directory does not exist'] }
  }
  const entries = fs.readdirSync(directory, { withFileTypes: true })
  const actualFiles = entries.filter(entry => entry.isFile()).map(entry => entry.name).sort()
  const unexpected = entries.filter(entry => !entry.isFile() || !expectedFiles.includes(entry.name))
    .map(entry => entry.name)
  const missing = expectedFiles.filter(name => !actualFiles.includes(name))
  if (missing.length) issues.push(`missing files: ${missing.join(', ')}`)
  if (unexpected.length) issues.push(`unexpected entries: ${unexpected.join(', ')}`)

  let manifest = null
  const manifestPath = path.join(directory, MANIFEST_FILENAME)
  if (fs.existsSync(manifestPath)) {
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    } catch (error) {
      issues.push(`manifest is not valid JSON: ${error.message}`)
    }
  }
  if (manifest) {
    if (manifest.format !== BACKUP_FORMAT) issues.push(`unsupported format: ${manifest.format}`)
    if (manifest.format_version !== BACKUP_FORMAT_VERSION) {
      issues.push(`unsupported format version: ${manifest.format_version}`)
    }
    if (manifest.database_file !== DATABASE_FILENAME) issues.push('manifest database_file is invalid')
  }

  let inspection = null
  const databasePath = path.join(directory, DATABASE_FILENAME)
  if (fs.existsSync(databasePath)) {
    try {
      inspection = await inspectDatabase(databasePath)
      if (inspection.integrity.length !== 1 || inspection.integrity[0] !== 'ok') {
        issues.push(`SQLite integrity_check failed: ${inspection.integrity.join(', ') || 'no result'}`)
      }
    } catch (error) {
      issues.push(`database cannot be inspected: ${error.message}`)
    }
  }
  if (manifest?.source && inspection) {
    if (manifest.source.sha256 !== inspection.sha256) issues.push('database SHA-256 does not match manifest')
    if (manifest.source.byte_length !== inspection.byteLength) issues.push('database byte length does not match manifest')
    if (manifest.source.schema_version !== inspection.schemaVersion) issues.push('schema version does not match manifest')
    if (JSON.stringify(manifest.source.table_counts) !== JSON.stringify(inspection.tableCounts)) {
      issues.push('table row counts do not match manifest')
    }
  } else if (manifest && !manifest.source) {
    issues.push('manifest source metadata is missing')
  }
  return {
    valid: issues.length === 0,
    directory,
    issues,
    manifest,
    inspection,
    evidenceBoundary: (
      'Local verification proves file identity and SQLite readability only; it is not a production restore drill.'
    ),
  }
}

export async function restoreDatabaseBackup(backupDirectory, outputFile) {
  const output = path.resolve(outputFile)
  if (fs.existsSync(output)) throw new Error(`restore output already exists: ${output}`)
  const verification = await verifyDatabaseBackup(backupDirectory)
  if (!verification.valid) throw new Error(`backup verification failed: ${verification.issues.join('; ')}`)
  fs.mkdirSync(path.dirname(output), { recursive: true })
  const temporary = `${output}.${process.pid}.${randomUUID()}.tmp`
  try {
    fs.copyFileSync(
      path.join(verification.directory, DATABASE_FILENAME),
      temporary,
      fs.constants.COPYFILE_EXCL,
    )
    const restored = await inspectDatabase(temporary)
    assertHealthy(restored, 'restored copy')
    if (restored.sha256 !== verification.inspection.sha256) {
      throw new Error('restored database SHA-256 does not match the verified backup')
    }
    fs.renameSync(temporary, output)
    return {
      output,
      sha256: restored.sha256,
      schemaVersion: restored.schemaVersion,
      tableCounts: restored.tableCounts,
      evidenceBoundary: (
        'The restore was written to a new local file and rechecked; the active database was not replaced.'
      ),
    }
  } catch (error) {
    fs.rmSync(temporary, { force: true })
    throw error
  }
}

function parseOptions(values) {
  const positional = []
  const options = {}
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index]
    if (!value.startsWith('--')) {
      positional.push(value)
      continue
    }
    const next = values[index + 1]
    if (!next || next.startsWith('--')) throw new Error(`missing value for ${value}`)
    options[value.slice(2)] = next
    index += 1
  }
  return { positional, options }
}

async function main(argv = process.argv.slice(2)) {
  const [command, ...rest] = argv
  const { positional, options } = parseOptions(rest)
  if (command === 'create') {
    if (!options.database || !options.output || positional.length) {
      throw new Error('usage: database-backup.js create --database FILE --output DIRECTORY')
    }
    console.log(JSON.stringify(await createDatabaseBackup(options.database, options.output), null, 2))
    return 0
  }
  if (command === 'verify') {
    if (positional.length !== 1 || Object.keys(options).length) {
      throw new Error('usage: database-backup.js verify DIRECTORY')
    }
    const result = await verifyDatabaseBackup(positional[0])
    console.log(JSON.stringify(result, null, 2))
    return result.valid ? 0 : 1
  }
  if (command === 'restore') {
    if (positional.length !== 1 || !options.output || Object.keys(options).length !== 1) {
      throw new Error('usage: database-backup.js restore DIRECTORY --output FILE')
    }
    console.log(JSON.stringify(await restoreDatabaseBackup(positional[0], options.output), null, 2))
    return 0
  }
  throw new Error('expected create, verify or restore command')
}

const isMain = process.argv[1]
  && path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1])
if (isMain) {
  main().then(code => {
    process.exitCode = code
  }).catch(error => {
    console.error(error.message)
    process.exitCode = 2
  })
}
