#!/usr/bin/env node
/**
 * B5587 —— **「闭合 union ↔ 中文映射」一致性闸门**（B5582/B5583/B5584/B5586 的同一形状，一次管住）
 *
 * 反复出现的缺陷形状：
 * ```
 * export type X = 'a' | 'b' | 'c';            // 3 个成员
 * const X_LABEL: Record<string, string> = { a: '甲', b: '乙' };   // 只写 2 个
 * return X_LABEL[k] ?? k;                     // 缺的那个"看起来能用"——印英文码
 * ```
 * 已经因此修过 4 次：紫微格局等级缺键、阴宅覆盖键缺键（B5422/B5582）、铁板 `special`（B5583）、
 * 诊断状态 11→6 与回测诊断 9→0（B5584）、事件类型 21→18（B5586）。
 *
 * 本闸门把"union 成员"与"映射键"**两侧都从源码解析**后对拍：
 *  - `missing`：union 有、映射没有 ⇒ **印英文码**（`--gate` 红）；
 *  - `extra`：映射有、union 没有 ⇒ 幽灵键（可能是历史值；只提示不红，避免误伤）。
 * 解析器自带 `expectUnion` 计数下限：解析失败（改名/换写法）会以"解析到 0 个"直接红，
 * 不会静默变成"两边都空 ⇒ 通过"。
 *
 * 用法：`node scripts/audit_enum_label_coverage.mjs [--json] [--gate] [--selftest]`
 */

import fs from 'node:fs';

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');

/**
 * pairs：`union` = 声明文件 + 类型名（+ 计数下限）；`map` = 映射所在文件 + 常量名。
 * 只登记"闭合 union"——开放集合（如阳宅各派 details 键、OSM 地物类型）不在此列。
 */
const PAIRS = [
  {
    id: 'eventType',
    union: { file: 'src/engine/types.ts', name: 'EventType', expect: 21 },
    map: { file: 'src/constants/eventLabels.ts', name: 'EVENT_LABELS' },
  },
  {
    id: 'diagnosticStatus',
    union: { file: 'src/engine/types.ts', name: 'DiagnosticStatus', expect: 11 },
    map: { file: 'src/utils/display_labels.ts', name: 'DIAGNOSIS_STATUS_LABEL' },
  },
  {
    id: 'eventDiagnosis',
    union: { file: 'src/engine/types.ts', name: 'EventDiagnosisCode', expect: 9 },
    map: { file: 'src/utils/display_labels.ts', name: 'EVENT_DIAGNOSIS_LABEL' },
  },
  {
    id: 'tiebanDomain',
    union: { file: 'src/engine/tieban/tieban_clause_index.ts', name: 'TiebanDomain', expect: 8 },
    map: { file: 'src/utils/display_labels.ts', name: 'CLAUSE_DOMAIN_LABEL' },
  },
  {
    id: 'patternLevel',
    union: { file: 'src/engine/ziwei/ziwei_patterns.ts', name: 'PatternLevel', expect: 4 },
    map: { file: 'src/utils/display_labels.ts', name: 'PATTERN_LEVEL_LABEL' },
  },
  {
    id: 'mansionSchool',
    union: { file: 'src/engine/mansion_config.ts', name: 'MansionSystems', expect: 5 },
    map: { file: 'src/utils/display_labels.ts', name: 'MANSION_SYSTEM_LABEL' },
  },
  {
    // 条文来源校勘：铁板 5 成员；映射同时服务邵子 6 成员（多出的两个登记在 allowExtra）
    id: 'clauseSourceVerificationTieban',
    union: { file: 'src/engine/tieban/tieban_clause_index.ts', name: 'SourceVerification', expect: 5 },
    map: { file: 'src/utils/display_labels.ts', name: 'SOURCE_VERIFICATION_LABEL' },
    allowExtra: ['verified_original', 'systematic_extrapolation'],
  },
  {
    id: 'clauseSourceVerificationShaozi',
    union: { file: 'src/engine/shaozi/shaozi_clause_index.ts', name: 'ShaoziSourceVerification', expect: 6 },
    map: { file: 'src/utils/display_labels.ts', name: 'SOURCE_VERIFICATION_LABEL' },
    allowExtra: ['verified', 'verified_original'],
  },
  {
    id: 'yinOverrideKey',
    union: { file: 'src/engine/fengshui/yin/manual_merge.ts', name: 'YinOverrideKey', expect: 28 },
    map: { file: 'src/utils/yin_content_labels.ts', name: 'YIN_OVERRIDE_LABELS' },
  },
];

const read = (p) => fs.readFileSync(p, 'utf8');

/**
 * B5587b —— **先剥注释再找 `;`**：`YinOverrideKey` 的联合体注释里带 `[lat,lng]; area?: number;`
 * （JSDoc 描述），直接 `indexOf(';')` 会把联合体截断成 8 个成员 —— 解析器自己必须像
 * `audit_comment_strip_usage` 那样先剥注释（本闸门首跑就是这么误报的）。
 * 保持字符位置不变（注释字符换成空格），这样后续切片仍对齐原文件。
 */
function stripCommentsKeepPositions(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/.*$/gm, (m, p1) => p1 + ' '.repeat(m.length - p1.length));
}

/**
 * 从源码里取 `export type NAME = … ;` 的类型体（到分号为止，允许换行）。
 * 找不到返回 null（由调用方判红，不吞）。
 */
function typeBody(rawSrc, name) {
  const src = stripCommentsKeepPositions(rawSrc);
  const re = new RegExp(`(?:export\\s+)?type\\s+${name}\\s*=`, 'm');
  const m = re.exec(src);
  if (!m) return null;
  const start = m.index + m[0].length;
  const end = src.indexOf(';', start);
  if (end < 0) return null;
  return src.slice(start, end);
}

/**
 * 解析 union 成员：
 *  - 普通字面量 `'a' | 'b'`；
 *  - 模板族 `` `sand:${'x'|'y'}` `` → `sand:x` / `sand:y`；
 *  - `Record<"A"|"B", T>` 这种也按字面量取（MansionSystems 走这条）。
 */
function parseUnion(body) {
  if (!body) return [];
  const out = new Set();
  // 先处理模板族（前缀 + 花括号里的字面量）
  const tpl = /([A-Za-z_$][\w$]*):\$\{([^}]*)\}/g;
  let rest = body;
  for (const m of body.matchAll(tpl)) {
    const prefix = m[1];
    for (const q of m[2].matchAll(/['"]([^'"]+)['"]/g)) out.add(`${prefix}:${q[1]}`);
    rest = rest.replace(m[0], '');
  }
  for (const q of rest.matchAll(/['"]([A-Za-z_][A-Za-z0-9_:|-]*)['"]/g)) out.add(q[1]);
  return [...out];
}

/**
 * 解析映射对象的键：`const NAME = {` 之后到 `} satisfies`/`};` 之间，
 * 取每行/每个 `key: value` 的**字面量键**（支持 `'sand:qinglong':` 这种引号键）。
 */
function parseMapKeys(src, name) {
  const re = new RegExp(`(?:export\\s+)?const\\s+${name}\\b[^=]*=\\s*\\{`, 'm');
  const m = re.exec(src);
  if (!m) return null;
  let i = m.index + m[0].length;
  let depth = 1;
  const start = i;
  while (i < src.length && depth > 0) {
    const ch = src[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') depth -= 1;
    i += 1;
  }
  const body = src.slice(start, i - 1);
  const keys = new Set();
  for (const km of body.matchAll(/(?:^|[,{])\s*(?:'([^']+)'|"([^"]+)"|([A-Za-z_$][\w$]*))\s*:/g)) {
    keys.add(km[1] ?? km[2] ?? km[3]);
  }
  return [...keys];
}

function checkPairFromSources(pair, uSrc, mSrc) {
  const members = parseUnion(typeBody(uSrc, pair.union.name));
  const keys = parseMapKeys(mSrc, pair.map.name);
  const missing = members.filter((m) => !keys?.includes(m));
  // allowExtra：同一张映射服务多个 union 时，另一个 union 的成员不算幽灵键
  const allow = new Set(pair.allowExtra ?? []);
  const extra = (keys ?? []).filter((k) => !members.includes(k) && !allow.has(k));
  return {
    id: pair.id,
    unionFile: pair.union.file,
    mapFile: pair.map.file,
    unionName: pair.union.name,
    mapName: pair.map.name,
    members: members.length,
    keys: keys?.length ?? 0,
    // 解析器自检：少于下限说明**解析失败**（改名/换写法），必须红，不能当成"0 个成员"
    parseFailed: members.length < pair.union.expect || keys === null,
    missing,
    extra,
    ok: members.length >= pair.union.expect && keys !== null && missing.length === 0,
  };
}

function checkPair(pair) {
  return checkPairFromSources(pair, read(pair.union.file), read(pair.map.file));
}

/**
 * 反证（两步都用同一份解析器，不另写判据）：
 *  ① union 3 个、映射 2 个 ⇒ 必须报 missing=gamma；
 *  ② 解析器遇到"改了写法/改名"必须判 parseFailed（不能静默成"两边都空 ⇒ 通过"）。
 */
if (args.includes('--selftest')) {
  const fakeUnion = parseUnion(`\n  | 'alpha'\n  | 'beta'\n  | 'gamma'`);
  const fakeKeys = ['alpha', 'beta'];
  const missing = fakeUnion.filter((m) => !fakeKeys.includes(m));
  const okSelf = fakeUnion.length === 3 && missing.join(',') === 'gamma';
  console.log(`self-test: union=${fakeUnion.length}（期望 3）｜missing=${missing.join(',') || '无'}（期望 gamma）`);
  process.exit(okSelf ? 0 : 1);
}

if (args.includes('--selftest-pair')) {
  const uSrc = ['export type Fake =', "  | 'alpha'", "  | 'beta'", "  | 'gamma'", ';', ''].join(String.fromCharCode(10));
  const mSrc = ['const FAKE_LABEL = {', "  alpha: '甲',", "  beta: '乙',", '};', ''].join(String.fromCharCode(10));
  const missing = checkPairFromSources(
    { id: 'fake', union: { file: 'x', name: 'Fake', expect: 3 }, map: { file: 'y', name: 'FAKE_LABEL' } },
    uSrc,
    mSrc,
  );
  const broken = checkPairFromSources(
    { id: 'broken', union: { file: 'x', name: 'Nope', expect: 3 }, map: { file: 'y', name: 'FAKE_LABEL' } },
    uSrc,
    mSrc,
  );
  const okSelf = missing.missing.join(',') === 'gamma' && broken.parseFailed === true;
  console.log(
    `self-test-pair: missing=${missing.missing.join(',') || '无'}（期望 gamma）｜改名后 parseFailed=${broken.parseFailed}（期望 true）`,
  );
  process.exit(okSelf ? 0 : 1);
}

const rows = PAIRS.map(checkPair);
const badParse = rows.filter((r) => r.parseFailed);
const withMissing = rows.filter((r) => r.missing.length > 0);
const withExtra = rows.filter((r) => r.extra.length > 0);
const ok = badParse.length === 0 && withMissing.length === 0;

const summary = {
  at: new Date().toISOString(),
  pairs: rows.length,
  missingTotal: withMissing.reduce((a, r) => a + r.missing.length, 0),
  extraTotal: withExtra.reduce((a, r) => a + r.extra.length, 0),
  parseFailed: badParse.map((r) => r.id),
  rows,
  ok,
};

if (AS_JSON) {
  process.stdout.write(JSON.stringify(summary, null, 1) + String.fromCharCode(10));
} else {
  console.log(
    `枚举映射覆盖：${rows.length} 对｜**缺键 ${summary.missingTotal}**｜幽灵键 ${summary.extraTotal}` +
      `｜解析失败 ${badParse.length}${ok ? ' ✅' : ' ✗'}`,
  );
  for (const r of rows) {
    const flags = [
      r.parseFailed ? '⚠解析失败' : '',
      r.missing.length ? `⚠缺 ${r.missing.join(',')}` : '',
      r.extra.length ? `·幽灵 ${r.extra.join(',')}` : '',
    ].filter(Boolean).join('｜');
    console.log(`  · ${r.unionName}(${r.members}) ↔ ${r.mapName}(${r.keys})${flags ? ' ' + flags : ' ✓'}`);
  }
}

if (GATE && !ok) process.exit(1);
process.exit(0);
