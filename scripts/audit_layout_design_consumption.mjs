/**
 * B4844 —— **「引擎产出 vs 面板消费」审计：门店 / 居家布局**
 *
 * 背景：`audit:details-gaps` 只覆盖阴宅/阳宅（`details` 是 `Record<string, unknown>`，缺陷温床）。
 * 门店/居家是**强类型结果**（`ShopLayoutDesign` / `ResidentialLayoutDesign`）——
 * 好处是读错字段 `tsc` 会报错；坏处是**"引擎算出来但没人读"**这一类（B4070/B4241 同族）仍然存在，
 * 且不会报错。
 *
 * 判据（三态）：
 * - `direct`  —— 前端有 `design.<key>` / `<obj>.<key>` 形式的读取
 * - `generic` —— 只被通用展开渲染（`Object.entries(...)`）
 * - `none`   —— 无读者 ⇒ **要么接上屏，要么删，要么写明理由**
 *
 * 用法：node scripts/audit_shop_design_consumption.mjs [--json] [--md <path>]
 */
import fs from 'node:fs';
import path from 'node:path';

/** 目标：界面类型定义 + 结果类型名 + 面板目录 */
export const TARGETS = [
  {
    id: 'shop',
    engine: 'src/engine/fengshui/yang/shop_layout_engine.ts',
    interfaceName: 'ShopLayoutDesign',
    panelDirs: ['src/components/panels', 'src/components/fengshui', 'src/components/visualizations'],
  },
  {
    id: 'residential',
    engine: 'src/engine/fengshui/yang/residential_layout_engine.ts',
    interfaceName: 'ResidentialLayoutDesign',
    panelDirs: ['src/components/panels', 'src/components/fengshui', 'src/components/visualizations'],
  },
];

/** 从源码里抽某个 interface 的**顶层**键（跳过嵌套对象/数组元素内部） */
export function extractInterfaceKeys(src, interfaceName) {
  const start = src.indexOf(`export interface ${interfaceName}`);
  if (start < 0) return [];
  // 从 `{` 起做花括号配平，取到匹配的 `}`
  const open = src.indexOf('{', start);
  if (open < 0) return [];
  let depth = 0;
  let end = -1;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end < 0) return [];
  const body = src.slice(open + 1, end);
  const keys = [];
  let d = 0;
  for (const rawLine of body.split(String.fromCharCode(10))) {
    const line = rawLine.trim();
    if (d === 0) {
      const m = /^([A-Za-z_$][\w$]*)\??\s*:/.exec(line);
      if (m) keys.push(m[1]);
    }
    for (const ch of line) {
      if (ch === '{' || ch === '<' || ch === '(' || ch === '[') d++;
      else if (ch === '}' || ch === '>' || ch === ')' || ch === ']') d--;
    }
    if (d < 0) d = 0;
  }
  return keys;
}

const walk = (d, out = []) => {
  if (!fs.existsSync(d)) return out;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tsx?|jsx?)$/.test(e.name)) out.push(p.split(String.fromCharCode(92)).join('/'));
  }
  return out;
};

/** 纯函数：判一个 key 的消费三态 */
export function classifyKey(key, sources) {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const directRe = new RegExp(`\\??\\.\\s*${esc}\\b|\\b${esc}\\s*[:=]|\\[\\s*['"]${esc}['"]\\s*\\]`);
  const genericRe = /Object\.(entries|values|keys)\s*\(/;
  let direct = 0;
  let generic = 0;
  for (const s of sources) {
    if (directRe.test(s)) direct++;
    else if (genericRe.test(s)) generic++;
  }
  const verdict = direct > 0 ? 'direct' : (generic > 0 ? 'generic' : 'none');
  return { key, verdict, direct, generic };
}

const JSON_OUT = process.argv.includes('--json');
const mdIdx = process.argv.indexOf('--md');
const MD_OUT = mdIdx >= 0 ? process.argv[mdIdx + 1] : null;

const report = { at: new Date().toISOString(), batch: 'B4844', targets: [] };
for (const t of TARGETS) {
  if (!fs.existsSync(t.engine)) continue;
  const keys = extractInterfaceKeys(fs.readFileSync(t.engine, 'utf8'), t.interfaceName);
  const sources = t.panelDirs.flatMap((d) => walk(d)).map((f) => fs.readFileSync(f, 'utf8'));
  const rows = keys.map((k) => classifyKey(k, sources));
  report.targets.push({
    id: t.id, interfaceName: t.interfaceName, keys: keys.length,
    direct: rows.filter((r) => r.verdict === 'direct').length,
    generic: rows.filter((r) => r.verdict === 'generic').length,
    none: rows.filter((r) => r.verdict === 'none').length,
    noneKeys: rows.filter((r) => r.verdict === 'none').map((r) => r.key),
    rows,
  });
}

if (MD_OUT) {
  const L = ['# 门店/居家布局：引擎产出 vs 面板消费（B4844）', ''];
  for (const t of report.targets) {
    L.push(`## ${t.id}（\`${t.interfaceName}\`，${t.keys} 键）`, '',
      `direct ${t.direct} ｜ generic ${t.generic} ｜ **none ${t.none}**`, '');
    if (t.noneKeys.length) {
      L.push('### ❌ 无读者', '');
      for (const k of t.noneKeys) L.push(`- \`${k}\``);
      L.push('');
    }
  }
  fs.writeFileSync(MD_OUT, L.join(String.fromCharCode(10)), 'utf8');
}
if (JSON_OUT) console.log(JSON.stringify(report, null, 2));
else {
  for (const t of report.targets) {
    console.log(`${t.id}（${t.interfaceName}）：${t.keys} 键 ｜ direct ${t.direct} ｜ generic ${t.generic} ｜ **无读者 ${t.none}**`);
    for (const k of t.noneKeys) console.log(`  ❌ ${k}`);
  }
}
