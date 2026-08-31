import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('GitHub Actions enforces locked tests and a production build', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/validation.yml'), 'utf8')
  assert.match(workflow, /permissions:\s*\n\s+contents: read/)
  assert.match(workflow, /npm ci/)
  assert.match(workflow, /npm test/)
  assert.match(workflow, /npm run build/)
  assert.ok(workflow.indexOf('npm test') < workflow.indexOf('npm run build'))
})
