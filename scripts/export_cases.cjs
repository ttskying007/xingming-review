/**
 * export_cases.cjs — 命例库导出为可审校 JSON（C3 录入管线）
 *
 * 用法:
 *   node scripts/export_cases.cjs [--source <case_library.json>] [--output <out.json>]
 *
 * 默认 source: server/data/case_library.json
 * 默认 output: stdout（可重定向到文件审校后再灌回 import_cases）
 * 行为：软删行（deleted）不导出；行按 id 排序；附加 meta 统计（性别/来源/标签分布）
 *       与逐行字段校验问题清单（必填项/取值范围，与客户端 importCases 校验对齐）。
 */

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
function argValue(name, def) {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1] : def;
}

const SOURCE = argValue('--source', path.join(__dirname, '..', 'server', 'data', 'case_library.json'));
const OUTPUT = argValue('--output', '');

/** 逐行校验（必填字段 + 取值范围），返回问题列表（空数组 = 合法） */
function validateRow(r) {
  const problems = [];
  if (typeof r.name !== 'string' || !r.name.trim()) problems.push('name 缺失');
  if (r.gender !== 'male' && r.gender !== 'female') problems.push('gender 非法');
  if (typeof r.birthYear !== 'number') problems.push('birthYear 缺失');
  if (typeof r.birthMonth !== 'number' || r.birthMonth < 1 || r.birthMonth > 12) problems.push('birthMonth 非法');
  if (typeof r.birthDay !== 'number' || r.birthDay < 1 || r.birthDay > 31) problems.push('birthDay 非法');
  if (typeof r.birthHour !== 'number' || r.birthHour < 0 || r.birthHour > 11) problems.push('birthHour 非法');
  if (typeof r.id !== 'string' || !r.id) problems.push('id 缺失');
  return problems;
}

let file;
try {
  file = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
} catch (err) {
  console.error(`[export_cases] 读取失败: ${SOURCE}`);
  console.error(err.message);
  process.exit(1);
}

const rows = Array.isArray(file) ? file : (file.cases ?? []);
const live = rows.filter((r) => !r.deleted).sort((a, b) => String(a.id ?? '').localeCompare(String(b.id ?? '')));

const issues = [];
for (const r of live) {
  for (const p of validateRow(r)) issues.push(`${r.id ?? '?'}: ${p}`);
}

const stats = { total: live.length, male: 0, female: 0, bySource: {}, byTag: {} };
for (const r of live) {
  if (r.gender === 'male') stats.male++;
  else if (r.gender === 'female') stats.female++;
  const src = r.source ?? 'user';
  stats.bySource[src] = (stats.bySource[src] ?? 0) + 1;
  for (const t of r.tags ?? []) stats.byTag[t] = (stats.byTag[t] ?? 0) + 1;
}

const payload = {
  meta: { exportedAt: new Date().toISOString(), source: SOURCE, ...stats, issues },
  cases: live,
};
const json = JSON.stringify(payload, null, 2);

if (OUTPUT) {
  fs.writeFileSync(OUTPUT, json, 'utf8');
  console.log(`[export_cases] 已导出 ${live.length} 条（校验问题 ${issues.length} 项）→ ${OUTPUT}`);
} else {
  process.stdout.write(json + '\n');
}
if (issues.length) {
  console.error('[export_cases] 审校问题：');
  issues.forEach((p) => console.error('  - ' + p));
}
