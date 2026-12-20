// 插件配置模块（纯 Node，无外部依赖，便于单独做回归测试）：
// 可上传类型白名单 + 视觉模型参数，持久化于 ~/.dsh/file-attachment.json。
import { readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

// 配置持久化路径；测试可通过 DSH_HOME 环境变量重定向。
export const CONFIG_PATH = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'file-attachment.json')

// 默认允许类型（三类：文档 / 代码 / 配置文件）；图片恒允许（image/*，不受此配置影响）
// 用户可在「设置 → 文件附件」页增删扩展名；此处仅为首启兜底与重置基准。
export const DEFAULT_TYPES = {
  doc: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'md', 'csv'],
  code: ['js', 'mjs', 'cjs', 'ts', 'jsx', 'tsx', 'py', 'java', 'c', 'h', 'cpp', 'cc', 'cs', 'go', 'rs', 'rb', 'php', 'swift', 'kt', 'sh', 'bash', 'ps1', 'sql', 'r', 'lua', 'pl'],
  config: ['json', 'yml', 'yaml', 'toml', 'ini', 'conf', 'cfg', 'env', 'properties', 'xml', 'html', 'css'],
  archive: ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso'],
  installer: ['exe', 'msi', 'apk', 'ipk', 'deb', 'rpm', 'dmg', 'pkg'],
  other: ['bin', 'log', 'dat'],
}

/** 规范化一个扩展名列表：小写、去点、去重、仅保留 [a-z0-9]；非法项丢弃。 */
export function normalizeTypeList(arr) {
  const out = []
  const seen = new Set()
  if (!Array.isArray(arr)) return out
  for (const raw of arr) {
    const s = String(raw ?? '').trim().toLowerCase().replace(/^\./u, '')
    if (s === '') continue
    if (!/^[a-z0-9]+$/u.test(s)) continue
    if (seen.has(s)) continue
    seen.add(s)
    out.push(s)
  }
  return out
}

/** 跨分类去重：同一扩展名只归属首个出现的分类（按 TYPE_KEYS 顺序），消除升级后新旧分类的重叠项。 */
const TYPE_KEYS = ['doc', 'code', 'config', 'archive', 'installer', 'other']
export function dedupeTypes(typed) {
  // 0.7.10 起 log 由「代码」迁入「其它」：老配置 code 里残留的 log 先搬到 other，
  // 否则跨分类去重会按 code→other 顺序把 log 判给 code，导致「其它」里配置的 log 被丢弃。
  if (Array.isArray(typed.code) && typed.code.includes('log')) {
    typed.code = typed.code.filter((ext) => ext !== 'log')
    if (!Array.isArray(typed.other)) typed.other = []
    if (!typed.other.includes('log')) typed.other.push('log')
  }
  const seen = new Set()
  for (const key of TYPE_KEYS) {
    const arr = typed[key]
    if (!Array.isArray(arr)) continue
    const kept = []
    for (const ext of arr) { if (!seen.has(ext)) { seen.add(ext); kept.push(ext) } }
    typed[key] = kept
  }
  return typed
}

// 多模态识别（VLM）默认参数：thinkingType/timeout 空值回退默认；
// baseURL/apiKey/model 不再回退默认——三项必须由用户显式配置，缺失时 describe_image 与
// /describe 统一提示「请正确配置视觉模型」，避免静默打到默认端点后报晦涩的连接错误。
// （下面 baseURL/model 的默认值仅作设置页 placeholder 示例参考。）
export const VLM_DEFAULTS = {
  baseURL: 'https://api.xiaomimimo.com/v1',
  apiKey: '',
  model: 'mimo-v2.5',
  thinkingType: 'disabled',
  timeout: 60, // 识别超时（秒）。实测 VLM 延迟波动大（12~73s），30s 会误杀多数请求
}

/** VLM 三项（baseURL/apiKey/model）任一为空时的统一提示。 */
export const VLM_CONFIG_ERROR = '请正确配置视觉模型（设置→文件附件填写 Base URL、API Key 与模型名称）'

/** 兜底 VLM 是否已正确配置：baseURL、apiKey、model 三项均非空。 */
export function isVlmConfigured(vlm) {
  return !!(vlm && vlm.baseURL !== '' && vlm.apiKey !== '' && vlm.model !== '')
}

/** 规范化多模态参数（trim 去空白）。baseURL/apiKey/model 不回退默认（空即未配置，由 isVlmConfigured 拦截）；thinkingType/timeout 空值回退默认。 */
export function normalizeVlm(raw) {
  const r = (raw && typeof raw === 'object') ? raw : {}
  const pickStr = (key) => (typeof r[key] === 'string' ? r[key].trim() : '')
  const pickOrDefault = (key) => (typeof r[key] === 'string' && r[key].trim() !== '' ? r[key].trim() : VLM_DEFAULTS[key])
  // 超时（秒）：正整数 1~600，非法回退默认
  const t = Number(r && r.timeout)
  const timeout = Number.isFinite(t) && t >= 1 && t <= 600 ? Math.floor(t) : VLM_DEFAULTS.timeout
  const baseURL = pickStr('baseURL')
  // 未填 Base URL = 不使用视觉模型：保存时清空 API Key 与模型名称
  return {
    baseURL,
    apiKey: baseURL === '' ? '' : pickStr('apiKey'),
    model: baseURL === '' ? '' : pickStr('model'),
    thinkingType: pickOrDefault('thinkingType'),
    timeout,
  }
}

/** 读取配置；文件缺失/损坏时回退默认值（配置齐全且已跨分类去重）。 */
export async function readConfig() {
  let stored = {}
  try {
    const text = await readFile(CONFIG_PATH, 'utf8')
    stored = JSON.parse(text) || {}
  } catch (err) {
    stored = {}
  }
  return {
    ...dedupeTypes({
      doc: normalizeTypeList(stored.doc),
      code: normalizeTypeList(stored.code),
      config: normalizeTypeList(stored.config),
      archive: normalizeTypeList(stored.archive),
      installer: normalizeTypeList(stored.installer),
      other: normalizeTypeList(stored.other),
    }),
    vlm: normalizeVlm(stored.vlm || stored.mimo),
  }
}

/** 保存配置（全量覆盖各类 + 多模态参数）；返回规范化后的配置。 */
export async function writeConfig(body) {
  // 跨分类去重（防御性）：浏览器半 applyConfig 已去重，此处再兜一层，防手改配置 / 并发 / 非浏览器客户端写入重叠项。
  const next = dedupeTypes({
    doc: normalizeTypeList(body && body.doc),
    code: normalizeTypeList(body && body.code),
    config: normalizeTypeList(body && body.config),
    archive: normalizeTypeList(body && body.archive),
    installer: normalizeTypeList(body && body.installer),
    other: normalizeTypeList(body && body.other),
  })
  next.vlm = normalizeVlm(body && (body.vlm || body.mimo))
  await writeFile(CONFIG_PATH, JSON.stringify(next, null, 2) + '\n', 'utf8')
  return next
}
