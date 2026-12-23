/**
 * B4008 — 「面板冒烟覆盖度」审计：SideNav 的导航项 vs `probe_vite7_panel_smoke.mjs` 的 TABS。
 *
 * 为什么需要：`smoke_prod` 是发布门禁的一步，它只遍历冒烟探针里写死的那 14 个导航项。
 * 但 `SideNav.tsx` 里有 29 个导航项 —— 若某个**前台显示**的面板从未被冒烟点过，
 * 它坏掉就没人发现（B3879「没有页面错误 ≠ 页面渲染出来了」的同族：**没点过的面板等于没测**）。
 *
 * 本脚本只做核对与报告，不改代码：列出「显示中但未覆盖」「已隐藏（不要求覆盖）」「已覆盖」三类。
 *
 * 用法：node scripts/audit_smoke_panel_coverage.mjs [--json] [--md <path>]
 */
import fs from 'node:fs';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(process.argv, ['--json', '--md'], 'node scripts/audit_smoke_panel_coverage.mjs [--json] [--md <path>]');

const navSrc = fs.readFileSync('src/components/layout/SideNav.tsx', 'utf8');
const smokeSrc = fs.readFileSync('scripts/probe_vite7_panel_smoke.mjs', 'utf8');

/** SideNav：按出现顺序取 label（含"号"的重复项去重） */
const navLabels = [...navSrc.matchAll(/label:\s*"([^"]+)"/g)].map((m) => m[1]);
const navUnique = [...new Set(navLabels)];

/** 冒烟 TABS */
const tabsMatch = smokeSrc.match(/const TABS = \[([\s\S]*?)\];/);
const tabs = tabsMatch
  ? [...tabsMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1])
  : [];

/** 前台隐藏的模块（配置侧）—— 这些**不要求**被冒烟覆盖 */
const cfg = JSON.parse(fs.readFileSync('server/data/license_data.json', 'utf8'));
const flags = cfg.moduleFlags ?? {};
const hiddenIds = Object.entries(flags).filter(([, v]) => v && v.hidden === true).map(([k]) => k);

/**
 * 导航文案 → 模块 id（只列与 moduleFlags 对应的；其余视为常显）
 * 说明：这里刻意**穷举**而不是猜前缀 —— 猜错会把“未覆盖”算成“已隐藏”。
 */
const LABEL_TO_ID = {
  'AI对话': 'aiChat',
  '奇门遁甲': 'qimen',
  六爻: 'liuyao',
  剖腹产择日: 'cesarean',
  案例对比: 'comparison',
  每日运势: 'dailyfortune',
  合盘配对: 'synastry',
  命例库: 'caselibrary',
  姓名学: 'nameAnalysis',
  迁坟计算: 'graveRelocation',
  K线: 'lifekline',
  百年批算: 'lifecycle',
};

const rows = navUnique.map((label) => {
  const id = LABEL_TO_ID[label] ?? null;
  const hidden = id ? hiddenIds.includes(id) : false;
  const covered = tabs.includes(label);
  return { label, id, hidden, covered };
});

const uncoveredShown = rows.filter((r) => !r.hidden && !r.covered);
const covered = rows.filter((r) => r.covered);
const hiddenNotRequired = rows.filter((r) => r.hidden);

const summary = {
  at: new Date().toISOString(),
  navTotal: rows.length,
  smokeTotal: tabs.length,
  covered: covered.map((r) => r.label),
  uncoveredShown: uncoveredShown.map((r) => r.label),
  hiddenNotRequired: hiddenNotRequired.map((r) => r.label),
};

fs.mkdirSync('docs/evidence', { recursive: true });
fs.writeFileSync(process.env.SMOKE_COVERAGE_FILE || 'docs/evidence/_tmp_b4008_smoke_coverage.json', JSON.stringify(summary, null, 1));

console.log(`导航项 ${summary.navTotal} ｜ 冒烟覆盖 ${summary.smokeTotal} ｜ 显示中未覆盖 **${uncoveredShown.length}**`);
console.log(`  已覆盖：${covered.map((r) => r.label).join('、')}`);
console.log(`  显示中未覆盖：${uncoveredShown.map((r) => r.label).join('、') || '—'}`);
console.log(`  已隐藏（不要求覆盖）：${hiddenNotRequired.map((r) => r.label).join('、') || '—'}`);

const mdIdx = process.argv.indexOf('--md');
if (mdIdx > 0) {
  const md = [
    '# 面板冒烟覆盖度（B4008）',
    '',
    `> 生成：${summary.at}｜SideNav 导航项 ${summary.navTotal} 个；冒烟 TABS ${summary.smokeTotal} 个`,
    '',
    '| 导航项 | 模块 id | 状态 |',
    '|---|---|---|',
    ...rows.map((r) => `| ${r.label} | ${r.id ?? '—'} | ${r.covered ? '已覆盖' : r.hidden ? '已隐藏（不要求）' : '**未覆盖**'} |`),
    '',
    `**显示中但未覆盖：${uncoveredShown.length} 个** —— 这些面板坏掉不会被冒烟发现（需补进 TABS 或说明为何不测）。`,
  ];
  fs.writeFileSync(process.argv[mdIdx + 1], md.join('\n') + '\n');
  console.log(`md → ${process.argv[mdIdx + 1]}`);
}

if (process.argv.includes('--json')) console.log(JSON.stringify(summary, null, 1));
