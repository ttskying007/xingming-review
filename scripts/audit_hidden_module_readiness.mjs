/**
 * B4007 — 「前台隐藏模块」的功能就绪度核对（配置陈旧风险）。
 *
 * 背景：`server/data/license_data.json` 里 7 个模块被前台隐藏（均为 2026-09-15 一次操作）。
 * 隐藏是**配置**不是缺陷；但若这些模块的引擎/面板/测试早已完备，长期隐藏就是**用户损失**。
 * 本脚本只做核对与报告，**不修改任何配置**（改前台形态属产品决定）。
 *
 * 用法：node scripts/audit_hidden_module_readiness.mjs [--json] [--md <path>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(process.argv, ['--json', '--md'], 'node scripts/audit_hidden_module_readiness.mjs [--json] [--md <path>]');

/** 模块 id → 面板组件 / 引擎目录 / 测试关键词 */
const MODULES = [
  { id: 'aiChat', label: 'AI 对话', panels: ['AIChatPanel'], engines: ['ai_chat_engine'], tests: ['ai_chat', 'chat'] },
  { id: 'qimen', label: '奇门遁甲', panels: ['QimenPanel'], engines: ['qimen'], tests: ['qimen'] },
  { id: 'liuyao', label: '六爻', panels: ['LiuyaoPanel'], engines: ['liuyao'], tests: ['liuyao'] },
  { id: 'cesarean', label: '剖腹产择日', panels: ['CesareanPlanningPanel'], engines: ['date_selection'], tests: ['cesarean', 'date_selection'] },
  { id: 'comparison', label: '命例对比', panels: ['CaseComparisonView'], engines: [], tests: ['case_comparison', 'b845'] },
  { id: 'dailyfortune', label: '每日运势', panels: ['DailyFortunePanel'], engines: [], tests: ['daily'] },
  { id: 'synastry', label: '双人合盘', panels: ['SynastryPanel'], engines: ['hehun', 'hepan'], tests: ['synastry', 'hepan', 'hehun'] },
];

function findFiles(dir, predicate) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...findFiles(p, predicate));
    else if (predicate(p)) out.push(p);
  }
  return out;
}

const panelFiles = findFiles('src/components', (p) => p.endsWith('.tsx'));
const engineFiles = findFiles('src/engine', (p) => p.endsWith('.ts'));
const testFiles = findFiles('tests', (p) => p.endsWith('.test.ts') || p.endsWith('.test.tsx'));

const rows = MODULES.map((m) => {
  const panels = panelFiles.filter((p) => m.panels.some((n) => path.basename(p) === `${n}.tsx`));
  // B4007b：Windows 路径是反斜杠 —— 首版 `p.includes('/qimen')` 恒 false（引擎文件恒 0，全部误判“未就绪”）
  const norm = (p) => p.split(String.fromCharCode(92)).join('/');
  // B4007c：引擎既可能是**目录**（`/qimen/…`）也可能是**文件名**（`ai_chat_engine.ts`、`qizheng_hepan.ts`）
  const engines = m.engines.flatMap((n) =>
    engineFiles.filter((p) => {
      const f = norm(p);
      return f.includes(`/${n}/`) || f.includes(`/${n}.ts`) || f.includes(`/${n}_`);
    }),
  );
  const tests = testFiles.filter((p) => m.tests.some((k) => path.basename(p).includes(k)));
  return {
    id: m.id,
    label: m.label,
    panel: panels[0] ?? null,
    engineFiles: engines.length,
    testFiles: tests.length,
    ready: !!panels[0] && (m.engines.length === 0 || engines.length > 0) && tests.length > 0,
  };
});

const summary = { at: new Date().toISOString(), total: rows.length, ready: rows.filter((r) => r.ready).length, rows };
fs.mkdirSync('docs/evidence', { recursive: true });
fs.writeFileSync(process.env.HIDDEN_READINESS_FILE || 'docs/evidence/_tmp_b4007_hidden_modules.json', JSON.stringify(summary, null, 1));

console.log(`前台隐藏模块就绪度：${summary.ready}/${summary.total} 已有「面板 + 引擎 + 测试」`);
for (const r of rows) {
  console.log(
    `  ${r.ready ? '✓' : '·'} ${r.id.padEnd(12)} 面板=${r.panel ? '有' : '无'} 引擎文件=${String(r.engineFiles).padStart(2)} 测试文件=${String(r.testFiles).padStart(3)}`,
  );
}

const mdIdx = process.argv.indexOf('--md');
if (mdIdx > 0) {
  const md = [
    '# 前台隐藏模块 · 功能就绪度核对（B4007）',
    '',
    `> 生成：${summary.at}｜数据源：\`server/data/license_data.json\` 的 \`moduleFlags\`（均为 2026-09-15 一次操作）`,
    '> **本报告只核对，不修改配置**：前台显示/隐藏属产品决定（后台「模块」页可切）。',
    '',
    '| 模块 | 名称 | 面板 | 引擎文件 | 测试文件 | 判定 |',
    '|---|---|---|---|---|---|',
    ...rows.map((r) => `| \`${r.id}\` | ${r.label} | ${r.panel ? '✓' : '—'} | ${r.engineFiles} | ${r.testFiles} | ${r.ready ? '**已就绪**' : '未就绪/待确认'} |`),
    '',
    '## 建议（需产品确认）',
    '',
    '- 「已就绪」的模块若长期隐藏，用户拿不到已有能力；是否恢复前台显示请产品拍板。',
    '- 「未就绪」的模块保持隐藏是合理的；若计划开放，需先补齐面板/测试。',
  ];
  fs.writeFileSync(process.argv[mdIdx + 1], md.join('\n') + '\n');
  console.log(`md → ${process.argv[mdIdx + 1]}`);
}

if (process.argv.includes('--json')) console.log(JSON.stringify(summary, null, 1));
