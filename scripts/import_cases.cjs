/**
 * import_cases.cjs — 命例批量导入管线（C3）
 *
 * 支持两种输入：
 *   JSON：数组或 { cases: [...] }（复用客户端 importCases 字段：
 *         name/gender/birthYear/birthMonth/birthDay/birthHour/locationName/tags/notes/notesHtml/starCode/source）
 *   文本：竖线分隔行（# 开头为注释），每行一个命例：
 *         名称|性别(男|女)|年|月|日|时(0-11)|地点|标签(逗号分隔)|备注
 *         示例：甲日寅月丙火透干|男|1986|2|15|4|北京|千里命稿,示范|木火通明，文采斐然
 *
 * 用法:
 *   node scripts/import_cases.cjs <input.json|input.txt> [--output <out.json>] [--source book] [--prefix book-]
 *
 * 输出：规范化命例数组（缺省 stdout）；校验失败的行列入 issues 并跳过；
 *       自动补 id（prefix+序号）、安星码（与前端 generateStarCode 同算法）、source 缺省。
 */

const fs = require('fs');

const MONTH_TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸', '子', '丑'];
const HOUR_DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 安星码生成（与 src/engine/case_library.ts generateStarCodeFromFields 逐字节一致） */
function starCode(c) {
  const yearPart = String(c.birthYear % 100).padStart(2, '0');
  const monthPart = MONTH_TIANGAN[c.birthMonth - 1] ?? String(c.birthMonth);
  const dayPart = String(c.birthDay).padStart(2, '0');
  const hourPart = HOUR_DIZHI[c.birthHour] ?? String(c.birthHour);
  const genderPart = c.gender === 'male' ? 'M' : 'F';
  return `${yearPart}${monthPart}${dayPart}${hourPart}${genderPart}`;
}

/** 文本行解析（竖线分隔，兼容表头缺失） */
function parseText(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  return lines.map((line) => {
    const parts = line.split('|').map((s) => s.trim());
    const [name, gender, year, month, day, hour, locationName, tagsStr, notes] = parts;
    return {
      name,
      gender,
      birthYear: Number(year),
      birthMonth: Number(month),
      birthDay: Number(day),
      birthHour: Number(hour ?? 0),
      locationName: locationName || undefined,
      tags: tagsStr ? tagsStr.split(/[,，]/).map((t) => t.trim()).filter(Boolean) : [],
      notes: notes || undefined,
    };
  });
}

/** 单行规范化 + 校验；通过返回规范化对象，失败返回 { problems } */
function normalize(raw, idx, sourceTag, prefix) {
  const problems = [];
  const c = { ...raw };
  // 性别归一（中文/英文/简写）
  if (c.gender === '男' || c.gender === 'M' || c.gender === 'm') c.gender = 'male';
  else if (c.gender === '女' || c.gender === 'F' || c.gender === 'f') c.gender = 'female';
  // 数字字段尝试转换；NaN 一律置 undefined 以便后续必填/范围校验拦截
  for (const k of ['birthYear', 'birthMonth', 'birthDay', 'birthHour', 'birthMinute', 'longitude', 'latitude']) {
    if (c[k] === undefined) continue;
    const n = typeof c[k] === 'number' ? c[k] : Number(c[k]);
    c[k] = Number.isNaN(n) ? undefined : n;
  }
  if (typeof c.name !== 'string' || !c.name.trim()) problems.push('name 缺失');
  if (c.gender !== 'male' && c.gender !== 'female') problems.push('gender 非法');
  if (typeof c.birthYear !== 'number') problems.push('birthYear 缺失');
  if (typeof c.birthMonth !== 'number' || c.birthMonth < 1 || c.birthMonth > 12) problems.push('birthMonth 非法');
  if (typeof c.birthDay !== 'number' || c.birthDay < 1 || c.birthDay > 31) problems.push('birthDay 非法');
  if (typeof c.birthHour !== 'number' || c.birthHour < 0 || c.birthHour > 11) problems.push('birthHour 非法');
  if (problems.length) return { problems };

  const id = typeof c.id === 'string' && c.id.trim() ? c.id.trim() : `${prefix}${String(idx + 1).padStart(3, '0')}`;
  return {
    id,
    name: c.name.trim().slice(0, 64),
    gender: c.gender,
    birthYear: c.birthYear,
    birthMonth: c.birthMonth,
    birthDay: c.birthDay,
    birthHour: c.birthHour,
    birthMinute: typeof c.birthMinute === 'number' ? c.birthMinute : undefined,
    longitude: typeof c.longitude === 'number' ? c.longitude : undefined,
    latitude: typeof c.latitude === 'number' ? c.latitude : undefined,
    locationName: typeof c.locationName === 'string' && c.locationName.trim() ? c.locationName.trim() : undefined,
    notes: typeof c.notes === 'string' && c.notes.trim() ? c.notes.trim() : undefined,
    notesHtml: typeof c.notesHtml === 'string' ? c.notesHtml : undefined,
    tags: Array.isArray(c.tags) ? c.tags.map((t) => String(t).trim()).filter(Boolean) : [],
    starCode: typeof c.starCode === 'string' && c.starCode.trim() ? c.starCode.trim() : starCode(c),
    source: sourceTag || (c.source === 'book' ? 'book' : 'user'),
  };
}

const args = process.argv.slice(2);
function argValue(name, def) {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1] : def;
}

const input = args.find((a) => !a.startsWith('--'));
if (!input) {
  console.error('用法: node scripts/import_cases.cjs <input.json|input.txt> [--output out.json] [--source book] [--prefix book-]');
  process.exit(1);
}
const OUTPUT = argValue('--output', '');
const SOURCE_TAG = argValue('--source', '');
const PREFIX = argValue('--prefix', 'book-');

let rawRows = [];
let fromText = false;
try {
  const content = fs.readFileSync(input, 'utf8');
  if (input.endsWith('.json')) {
    const parsed = JSON.parse(content);
    rawRows = Array.isArray(parsed) ? parsed : (parsed.cases ?? []);
  } else {
    fromText = true;
    rawRows = parseText(content);
  }
} catch (err) {
  console.error(`[import_cases] 读取失败: ${input}`);
  console.error(err.message);
  process.exit(1);
}

const out = [];
const issues = [];
for (let i = 0; i < rawRows.length; i++) {
  const r = normalize(rawRows[i], i, SOURCE_TAG, PREFIX);
  if (r.problems) {
    issues.push(`[${i}] ${rawRows[i].name ?? '?'}: ${r.problems.join('、')}`);
    continue;
  }
  out.push(r);
}
// id 去重检查
const seen = new Set();
for (const r of out) {
  if (seen.has(r.id)) issues.push(`重复 id: ${r.id}`);
  seen.add(r.id);
}

const payload = {
  meta: {
    importedAt: new Date().toISOString(),
    input,
    format: fromText ? 'text' : 'json',
    total: rawRows.length,
    ok: out.length,
    skipped: issues.length,
  },
  cases: out,
};
const json = JSON.stringify(payload, null, 2);

if (OUTPUT) {
  fs.writeFileSync(OUTPUT, json, 'utf8');
  console.log(`[import_cases] 成功 ${out.length}/${rawRows.length} 条 → ${OUTPUT}`);
} else {
  process.stdout.write(json + '\n');
}
if (issues.length) {
  console.error('[import_cases] 校验问题（已跳过）：');
  issues.forEach((p) => console.error('  - ' + p));
}
