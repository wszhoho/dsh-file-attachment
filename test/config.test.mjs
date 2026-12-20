// 配置模块回归测试：node --test test/*.test.mjs
// 覆盖 0.7.11（清空 VLM）、0.7.12（保存不崩）、0.7.13（log 从 code 迁到 other）三次线上回归。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// config.js 在导入时读取 DSH_HOME 决定配置文件路径，先重定向到临时目录再动态导入。
const home = mkdtempSync(join(tmpdir(), 'dsh-fa-config-test-'))
process.env.DSH_HOME = home
const cfg = await import('../lib/config.js')
test.after(() => rmSync(home, { recursive: true, force: true }))

test('normalizeTypeList：小写、去点、去重、丢弃非法项', () => {
  assert.deepEqual(cfg.normalizeTypeList([' .LOG ', 'log', 'JPG', 'a-b', '', null, 7]), ['log', 'jpg', '7'])
})

test('dedupeTypes：老配置 code 中残留的 log 迁移到 other', () => {
  const typed = cfg.dedupeTypes({ doc: [], code: ['js', 'log'], config: [], archive: [], installer: [], other: ['bin', 'dat'] })
  assert.deepEqual(typed.code, ['js'])
  assert.deepEqual(typed.other, ['bin', 'dat', 'log'])
})

test('dedupeTypes：other 已有 log 时不重复添加', () => {
  const typed = cfg.dedupeTypes({ doc: [], code: ['log'], config: [], archive: [], installer: [], other: ['log', 'bin'] })
  assert.deepEqual(typed.code, [])
  assert.deepEqual(typed.other, ['log', 'bin'])
})

test('dedupeTypes：普通跨分类重复仍按 doc→code→config→archive→installer→other 首现优先', () => {
  const typed = cfg.dedupeTypes({ doc: ['zip'], code: ['js', 'zip'], config: [], archive: ['zip', 'rar'], installer: [], other: [] })
  assert.deepEqual(typed.doc, ['zip'])
  assert.deepEqual(typed.code, ['js'])
  assert.deepEqual(typed.archive, ['rar'])
})

test('normalizeVlm：baseURL 为空时清空 apiKey/model，timeout 非法回退默认', () => {
  assert.deepEqual(cfg.normalizeVlm({ baseURL: '  ', apiKey: 'sk-x', model: 'm', thinkingType: '', timeout: 9999 }), {
    baseURL: '',
    apiKey: '',
    model: '',
    thinkingType: 'disabled',
    timeout: 60,
  })
  assert.equal(cfg.normalizeVlm({ baseURL: ' https://x/v1 ', apiKey: ' sk ', model: ' m ', timeout: 30 }).baseURL, 'https://x/v1')
  assert.equal(cfg.normalizeVlm({ baseURL: null }).apiKey, '')
})

test('readConfig/writeConfig：保存带 log 的 other 后落盘保留，读取可还原（0.7.13 回归）', async () => {
  // 复现用户 0.7.12 现场：老 code 含 log，other 无 log，vlm 已清空
  writeFileSync(cfg.CONFIG_PATH, JSON.stringify({ code: ['js', 'log'], other: ['bin', 'dat'], vlm: { baseURL: '', apiKey: '', model: '', thinkingType: 'disabled', timeout: 60 } }, null, 2))
  const loaded = await cfg.readConfig()
  assert.deepEqual(loaded.code, ['js'])
  assert.deepEqual(loaded.other, ['bin', 'dat', 'log'])
  assert.equal(loaded.vlm.baseURL, '')
  assert.equal(loaded.vlm.apiKey, '')

  // 用户在「其它」新增 log 并保存（code 不再含 log），落盘后 other 必须包含 log
  const saved = await cfg.writeConfig({ ...loaded, other: ['bin', 'log', 'dat'], vlm: { baseURL: '', apiKey: 'sk', model: 'm' } })
  assert.ok(saved.other.includes('log'))
  const disk = JSON.parse(readFileSync(cfg.CONFIG_PATH, 'utf8'))
  assert.ok(disk.other.includes('log'))
  assert.ok(!disk.code.includes('log'))
  assert.equal(disk.vlm.apiKey, '')
  assert.equal(disk.vlm.model, '')
  const reloaded = await cfg.readConfig()
  assert.ok(reloaded.other.includes('log'))
  assert.ok(!reloaded.code.includes('log'))
})

test('writeConfig：body 中 code 含 log、other 缺 log 时保存后迁到 other', async () => {
  const saved = await cfg.writeConfig({ code: ['js', 'log'], other: ['bin', 'dat'] })
  assert.deepEqual(saved.code, ['js'])
  assert.deepEqual(saved.other, ['bin', 'dat', 'log'])
  const disk = JSON.parse(readFileSync(cfg.CONFIG_PATH, 'utf8'))
  assert.deepEqual(disk.code, ['js'])
  assert.deepEqual(disk.other, ['bin', 'dat', 'log'])
})
