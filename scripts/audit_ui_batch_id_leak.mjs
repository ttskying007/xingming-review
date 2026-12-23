#!/usr/bin/env node
/**
 * **B5265 —— UI 文本里的批次号（`Bxxxx`）也要清。**
 *
 * 由来：B5264 把 **引擎报告文本**里的批次号清零（32→0），但同一类缺陷在 **组件 JSX** 里也有：
 * 实测 `baZiPanel` 的四个小节标题写着「…（B1674 接通显示）」、紫微「（B2672 注记级…）」、
 * 阴宅 3D「B1131 坡度流速模型…」、阴宅工具条对话框「家族墓真值录入（B1222）」、
 * 后台按钮 tooltip「B2598：…」、阴宅「数据完整性」tooltip「B2738 …」——
 * **用户/管理员都能看到**。
 *
 * 判据（只认两种真正的展示位置，不查注释）：
 *  ① JSX 文本节点：`>` 之后直接出现 `Bxxxx`（该行不含 `//` 或 `/*`）；
 *  ② 展示型 props：`title|label|text|placeholder|desc|hint` 的字符串字面量里含 `Bxxxx`。
 *
 * 用法：`node scripts/audit_ui_batch_id_leak.mjs [--gate] [--json]`
 * 退出码：0 无泄漏；1 有泄漏（--gate）
 */
import fs from 'node:fs';
import path from 'node:path';
import { stripCommentLines } from './lib/comment_strip.mjs';

const GATE = process.argv.includes('--gate');
const AS_JSON = process.argv.includes('--json');
const ROOT = process.env.UI_LEAK_ROOT || 'src/components';

function collectFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.tsx')) out.push(p);
    }
  };
  walk(dir);
  return out;
}

const PROBE_PROP = /\b(title|label|text|placeholder|desc|hint)\s*[:=]\s*['"][^'"]*\bB[0-9]{3,5}\b/;
const PROBE_JSX = />[^<>{}]*\bB[0-9]{3,5}\b/;
/**
 * 剥注释走**单一真源** `scripts/lib/comment_strip.mjs`（B4880 纪律）：
 * 这里需要"行号不变"，所以用 `stripCommentLines`（逐行置空）。
 * 置空行 == '' ⇒ 该行是注释，跳过。
 */
const isComment = (line) => stripCommentLines(line) === '';

const files = collectFiles(ROOT);
const hits = [];
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split(String.fromCharCode(10));
  lines.forEach((line, i) => {
    if (isComment(line)) return;
    if (PROBE_JSX.test(line) && !/\/\/|\/\*/.test(line)) {
      hits.push({ file: f, line: i + 1, kind: 'jsx', text: line.trim().slice(0, 90) });
    } else if (PROBE_PROP.test(line)) {
      hits.push({ file: f, line: i + 1, kind: 'prop', text: line.trim().slice(0, 90) });
    }
  });
}

const BASELINE = Number(process.env.UI_BATCH_ID_BASELINE ?? 0);
const uniq = hits.filter((h, idx) => hits.findIndex((x) => x.file === h.file && x.line === h.line) === idx);

if (AS_JSON) {
  console.log(JSON.stringify({ files: files.length, leaks: uniq.length, baseline: BASELINE, rows: uniq }, null, 1));
} else {
  console.log(`UI 文本里的批次号：**${uniq.length}** 处（扫描 ${files.length} 个 .tsx；基线 ${BASELINE}）`);
  for (const h of uniq.slice(0, 20)) console.log(`  ✗ ${h.file}:${h.line} [${h.kind}] ${h.text}`);
}
process.exit(uniq.length > BASELINE && GATE ? 1 : 0);
