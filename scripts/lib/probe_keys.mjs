/**
 * B4105 — **探针"先看结构再取值"的一行工具**
 *
 * 由来：本段（B4074/B4066/B4095/B4101/B4102/B4104）**6 次**栽在"字段在哪一层/叫什么"：
 *   · `details.recommendations` → 实际在 `results[0].recommendations`
 *   · `input.requestedRadiusKm` → 只在无 bbox 时写
 *   · `details.xueQing` → 顶层没有该键（只经 `veinStandard.xueQing`）
 *   · `tieban.benMingShu` / `huangji.yearGua` / `dading.yuanShu` → 名字完全不同
 *   · `details.waterFeatures` → 空；实际是 `waterFeaturesList` + `waterSourceBreakdown`
 *   · 反过来也有一次：`bySource` 明明有，我却去读被覆盖的 `result.water` ⇒ **误判"未完成"**
 *
 * 每次的成本都不是"多看一眼"，而是**一整轮猜测 + 一次错误结论**。
 * 这个文件就是那句"多看一眼"。
 *
 * 用法（探针里）：
 * ```js
 * import { dumpKeys, pickPath, describeShape } from './lib/probe_keys.mjs';
 * const det = rep.results?.[0]?.details ?? {};
 * dumpKeys(det, 'details');                       // 一行看到所有键
 * dumpKeys(det, 'details', { filter: /water/i }); // 只看相关键
 * const list = pickPath(det, 'waterFeaturesList') ?? pickPath(det, 'waterFeatures'); // 候选名兜底
 * console.log(describeShape(list));               // 元素结构 + 条数
 * ```
 */
import process from 'node:process';
import { pathToFileURL } from 'node:url';

/**
 * 打印对象的所有键（可选过滤 / 附带值的类型与长度），返回 keys 数组便于断言。
 * @param {unknown} obj
 * @param {string} label 前缀标签（便于多对象区分）
 * @param {{ filter?: RegExp, max?: number, showTypes?: boolean }} [opts]
 */
export function dumpKeys(obj, label = '', opts = {}) {
  const { filter, max = 200, showTypes = true } = opts;
  if (obj == null || typeof obj !== 'object') {
    console.log(`[keys] ${label} = ${obj === null ? 'null' : typeof obj}`);
    return [];
  }
  const keys = Object.keys(obj).filter((k) => !filter || filter.test(k));
  const shown = keys.slice(0, max);
  const parts = shown.map((k) => {
    if (!showTypes) return k;
    const v = obj[k];
    if (Array.isArray(v)) return `${k}[${v.length}]`;
    if (v === null) return `${k}=null`;
    if (typeof v === 'object') return `${k}{${Object.keys(v).length}}`;
    if (typeof v === 'string') return `${k}="${v.slice(0, 18)}${v.length > 18 ? '…' : ''}"`;
    return `${k}=${v}`;
  });
  console.log(`[keys] ${label} (${keys.length}) ${parts.join('  ')}${keys.length > max ? ' …' : ''}`);
  return keys;
}

/**
 * 按"候选名列表"安全取值 —— 把"猜错名字"的成本从"整轮"降到"一次 fallback"。
 * @param {unknown} obj
 * @param {string | string[]} path 单个名字或候选名数组
 */
export function pickPath(obj, path) {
  const names = Array.isArray(path) ? path : [path];
  for (const n of names) {
    if (obj && typeof obj === 'object' && n in obj) return obj[n];
  }
  return undefined;
}

/** 描述一个值/数组的形状（条数 + 首元素键），用于确认"这是不是我要的那份数据" */
export function describeShape(v, label = '') {
  if (Array.isArray(v)) {
    const first = v[0];
    const keys = first && typeof first === 'object' ? Object.keys(first).slice(0, 12) : [];
    return { label, kind: 'array', length: v.length, elementKeys: keys };
  }
  if (v && typeof v === 'object') {
    return { label, kind: 'object', keys: Object.keys(v).slice(0, 20) };
  }
  return { label, kind: v === null ? 'null' : typeof v };
}

/** 探针常用的"结构自证"输出：直接 console.log 一行 */
export function printShape(v, label = '') {
  const d = describeShape(v, label);
  console.log(`[shape] ${label}: ${JSON.stringify(d)}`);
  return d;
}

// 直接执行时可当作 CLI：node scripts/lib/probe_keys.mjs '{"a":1}'
const isCli = (() => {
  try {
    // Windows 路径要用 pathToFileURL（手拼 "file://" 会得到两斜杠，与 import.meta.url 的三斜杠不等）
    return !!process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
  } catch { return false; }
})();
if (isCli) {
  const raw = process.argv[2];
  if (!raw) {
    console.log('用法：node scripts/lib/probe_keys.mjs \'<json>\' [filterRegex]');
    process.exit(0);
  }
  try {
    const obj = JSON.parse(raw);
    dumpKeys(obj, 'input', { filter: process.argv[3] ? new RegExp(process.argv[3]) : undefined });
  } catch (e) {
    console.error('不是合法 JSON：', String(e).slice(0, 120));
    process.exit(1);
  }
}
