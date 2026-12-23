#!/usr/bin/env node
/**
 * B5683（复审 ERR-01 的"221 个候选"）—— **把静默兜底候选分成三类，禁止一刀切**。
 *
 * 复审原文：「`audit_fengshui_silent_fallbacks` 返回 0 但报 221 个未留痕候选……
 * 正则结果不是 221 个已确认缺陷；单位格式默认、精度替代、业务规则回填必须拆开审查。」
 *
 * 本工具只做**分诊**（不判违规）：
 *   · format-parse：单位/分隔/字符串解析的默认值（`?? 'm'`、`?? ''`）—— 不影响结论；
 *   · quality-metadata：精度/置信度/分辨率的替代值（`SOURCE_ACCURACY ?? 50`）—— 必须能在报告里看见；
 *   · business-table：查表落具体业务默认值（山→卦、五行、吉凶）—— **最高风险，必须带 reason**。
 *
 * 用法：node scripts/triage_silent_fallbacks.mjs [--json] [--md <path>]
 * 退出码：0 报告（不是门禁）；2 参数错误
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { evidencePath } from './lib/out_path.mjs';
import { SAFE_FALLBACK_TABLES } from './lib/silent_fallback_whitelist.mjs';

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const mdIdx = args.indexOf('--md');
const MD_OUT = mdIdx >= 0 ? args[mdIdx + 1] : null;

let report;
try {
  const out = execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 180_000,
  });
  report = JSON.parse(out);
} catch (e) {
  console.error(`普查脚本失败：${e instanceof Error ? e.message : String(e)}`);
  process.exit(2);
}

const sites = Array.isArray(report.riskySites) ? report.riskySites : [];

/** 判定顺序：业务表 > 质量元数据 > 格式解析（宁可把可疑的归业务类，不静默放行） */
const BUSINESS_TABLE = /(MOUNTAIN|GUA|WUXING|WUXING_|DIRECTION|SCHOOL|BAGUA|JIU_XING|LUOSHU|TABLE|TABLES|_MAP$|MAP_|RULES|LEVEL_SCORE|STAR|NUM|PALACE|TARGET|KIND|MULTIPLIER|FENJIN|XIANTIAN|HOUTIAN|CLASSIC|PATTERN|WEIGHT|SCORE|SCORES|DIR_ANGLES|DEGREES)/i;
const QUALITY = /(SOURCE_ACCURACY|ACCURACY|CONFIDENCE|resolution|RESOLUTION|validRate|VALID_RATE|precision)/i;
const FORMAT_FALLBACK = /^(['"]\s*['"]|'m'|'km'|'ft'|'.*'|m)$/;

function classify(site) {
  const table = String(site.table ?? '');
  const code = String(site.code ?? '');
  const fallback = String(site.fallback ?? '');
  // ①a 纯展示表/色值/备选优劣文案（不参与评分）
  if (/(^|_)(COLOR|COLORS)$|TYPE_TO_KIND|^(pros|cons|notes|decisionNotes)$/i.test(table)) return 'display-default';
  if (/无法判定|无明显|无可比|暂缺/.test(fallback)) return 'display-default';
  // ① 纯展示占位（'?' / '' / 未知 / 无 / —）——不承载业务结论
  if (/^(['"]\s*[?？—]?\s*['"]|\?|未知|无|其他|未判定|未收录.*)$/.test(fallback)) return 'display-default';
  // ② 计数初始化（`byX[v] = (byX[v] || 0) + 1`）——累加器初值
  if (/\|\|\s*0\s*\)\s*\+\s*1|by[A-Z][A-Za-z]*\[/.test(code) && fallback === '0') return 'counter-init';
  // ③ 越界守卫（`return -1` / `return null` 且代码里有边界比较）——明确拒绝，不是默认值
  if (/(return\s+(-?\d+|null|null as any)|<\s*0\s*\|\||>=\s*(this\.)?[wh]|offset\s*<\s*0)/.test(code) && /^-?\d+$|null/.test(fallback)) return 'guard-return';
  // ③b 颜色/色调表（3D 标注配色、tone→颜色）缺键落默认色——纯展示
  if (/COLOR|Colors?/i.test(table) && /(#|0x)[0-9a-f]/i.test(code)) return 'display-color';
  if (table === 'toneMap') return 'display-default';
  // ③c 数组/网格索引兜底（`slope[idx] \|\| 0`、`field[i] ?? 0`）——越界按"无该格数据"处理
  if (/^(field|slope|flowAcc|computedFlowAcc|computedSlope|elevs|sorted|flowClass|peakFlowM3s|ringRatios|fillDepth|c|ratio|speedRatio|sampleIdx|wxCount|mounts|layerObjects|return)$/.test(table)) {
    return 'numeric-index';
  }
  // ③d 权重表默认（`W[it.key] ?? 10`、`CHAIN_W[...] ?? 60`）——进评分，按业务表登记
  if (/^(W|CHAIN_W)$/.test(table)) return 'business-table';
  // ④ 业务表查不到就落具体业务值（星号/卦/五行/方位…）——最高风险
  if (BUSINESS_TABLE.test(table) || /[\u4e00-\u9fa5]/.test(fallback)) return 'business-table';
  if (QUALITY.test(table) || QUALITY.test(code)) return 'quality-metadata';
  if (FORMAT_FALLBACK.test(fallback) || /(unit|单位|toFixed|format|parse)/i.test(code)) return 'format-parse';
  return 'unclassified';
}

/**
 * 关键一步：**与白名单交叉核对**。`audit_fengshui_silent_fallbacks --gate` 能通过，
 * 说明业务表默认值大多已在 `SAFE_FALLBACK_TABLES` 里登记过理由（a/b/c 三类）。
 * 分诊如果不看白名单，就会把"已登记"误报成"未留痕"（复审原话也提醒正则不是缺陷数）。
 */
const WL = SAFE_FALLBACK_TABLES ?? {};
const reasonOf = (table) => {
  const v = WL[table];
  if (!v) return null;
  return typeof v === 'string' ? v : (v.reason ?? null);
};
const classified = sites.map((s) => {
  const triage = classify(s);
  const reason = reasonOf(String(s.table ?? ''));
  return { ...s, triage, whitelisted: !!reason, whitelistReason: reason };
});
const counts = classified.reduce((acc, s) => { acc[s.triage] = (acc[s.triage] ?? 0) + 1; return acc; }, {});
const business = classified.filter((s) => s.triage === 'business-table');
const businessUnregistered = business.filter((s) => !s.whitelisted);
const businessRegistered = business.filter((s) => s.whitelisted);
const quality = classified.filter((s) => s.triage === 'quality-metadata');
const unclassified = classified.filter((s) => s.triage === 'unclassified');

const out = {
  at: new Date().toISOString(),
  total: sites.length,
  counts,
  businessRegistered: businessRegistered.length,
  businessUnregistered: businessUnregistered.length,
  unregistered: businessUnregistered.map((s) => ({ file: s.file, line: s.line, table: s.table, fallback: s.fallback, code: s.code })),
  business: business.map((s) => ({ file: s.file, line: s.line, table: s.table, fallback: s.fallback, code: s.code })),
  quality: quality.map((s) => ({ file: s.file, line: s.line, table: s.table, fallback: s.fallback })),
  unclassified,
};

if (MD_OUT) {
  const lines = [
    '# 静默兜底分诊（ERR-01）', '',
    `普查候选 **${sites.length}** 处（正则命中，不等于缺陷）：`,
    '',
    '| 类别 | 数量 | 处置口径 |',
    '|---|---:|---|',
    `| business-table（查表落业务默认） | ${counts['business-table'] ?? 0} | **必须带 reason/留痕**，无留痕即缺陷候选 |`,
    `| quality-metadata（精度/置信替代） | ${counts['quality-metadata'] ?? 0} | 必须能在报告元数据里看见（quality/degraded/warning） |`,
    `| display-default（纯展示占位） | ${counts['display-default'] ?? 0} | 不影响结论，可保留 |`,
    `| numeric-index（数组/网格索引越界） | ${counts['numeric-index'] ?? 0} | 越界按"无该格数据"，可保留 |`,
    `| display-color（3D 标注配色） | ${counts['display-color'] ?? 0} | 纯展示色，可保留 |`,
    `| counter-init（计数初始化） | ${counts['counter-init'] ?? 0} | 累加器初值，可保留 |`,
    `| guard-return（越界/守卫） | ${counts['guard-return'] ?? 0} | 明确拒绝，可保留 |`,
    `| format-parse（单位/字符串默认） | ${counts['format-parse'] ?? 0} | 不影响结论，可保留 |`,
    `| unclassified | ${counts.unclassified ?? 0} | 需人工看代码 |`,
    '',
    `其中 **已登记理由 ${businessRegistered.length}** ｜ **未登记 ${businessUnregistered.length}**（未登记才是真缺口）。`,
    '',
    '## 未登记的业务表默认值（真缺口候选）', '',
    '| 文件:行 | 表 | 默认值 | 代码 |',
    '|---|---|---|---|',
    ...businessUnregistered.slice(0, 120).map((s) => `| \`${s.file}:${s.line}\` | \`${s.table}\` | \`${s.fallback}\` | \`${String(s.code).slice(0, 90)}\` |`),
    businessUnregistered.length > 120 ? `\n…共 ${businessUnregistered.length} 条，列前 120。` : '',
    '',
    '## business-table 全量清单（前 80）', '',
    '| 文件:行 | 表 | 默认值 | 代码 |',
    '|---|---|---|---|',
    ...business.slice(0, 80).map((s) => `| \`${s.file}:${s.line}\` | \`${s.table}\` | \`${s.fallback}\` | \`${String(s.code).slice(0, 90)}\` |`),
    business.length > 80 ? `\n…共 ${business.length} 条，列前 80。` : '',
  ];
  fs.mkdirSync(path.dirname(MD_OUT), { recursive: true });
  fs.writeFileSync(MD_OUT, lines.join('\n'), 'utf8');
}

if (AS_JSON) console.log(JSON.stringify(out, null, 1));
else {
  console.log(`静默兜底分诊：候选 ${sites.length} 处`);
  for (const [k, v] of Object.entries(counts).sort((a, b) => b[1] - a[1])) console.log(`· ${k} ${v}`);
}
