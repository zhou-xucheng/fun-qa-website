import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function jpegDimensions(buffer) {
  assert.equal(buffer[0], 0xff)
  assert.equal(buffer[1], 0xd8)
  let offset = 2
  const startOfFrame = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf])
  while (offset + 8 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1
      continue
    }
    const marker = buffer[offset + 1]
    if (startOfFrame.has(marker)) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) }
    }
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2
      continue
    }
    const length = buffer.readUInt16BE(offset + 2)
    if (length < 2) break
    offset += length + 2
  }
  throw new Error('JPEG dimensions not found')
}

test('README evidence binds three browser screenshots and a configurable API proxy', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/browser-evidence.json'), 'utf8'))
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8')
  const viteConfig = fs.readFileSync(path.join(ROOT, 'vite.config.js'), 'utf8')
  assert.equal(manifest.screenshots.length, 3)
  assert.equal(manifest.observed_page_metrics.inner_width, 1440)
  assert.ok(manifest.observed_page_metrics.document_scroll_width <= 1440)
  for (const item of manifest.screenshots) {
    const filename = path.join(ROOT, 'docs', item.file)
    const bytes = fs.readFileSync(filename)
    assert.ok(bytes.length > 50_000, `${item.file} is unexpectedly small`)
    assert.equal(bytes.length, item.bytes)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), item.sha256)
    assert.deepEqual(jpegDimensions(bytes), { width: item.width, height: item.height })
    assert.ok(readme.includes(`docs/${item.file}`), `${item.file} is not referenced by README`)
  }
  assert.match(viteConfig, /process\.env\.VITE_API_PROXY_TARGET \|\| 'http:\/\/localhost:3019'/)
  assert.match(manifest.evidence_boundary, /do not prove production deployment/)
})
