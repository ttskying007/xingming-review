/**
 * B417 运行日志统计分析（docs/运行日志分析报告_B417_20260910.md 同款口径）
 * 用法：node scripts/analyze_user_activity.mjs [--dir server/data]
 * 输出：事件总量/类型分布、4xx/5xx 路径 Top、慢请求 Top（>1.5s）、map/geo/calc/layout 概览
 */
import fs from 'fs';
import path from 'path';

const dirArg = process.argv.indexOf('--dir');
const dir = dirArg > -1 ? process.argv[dirArg + 1] : 'server/data';
const files = fs.readdirSync(dir).filter(f => /^user_activity-/.test(f)).sort();

let total = 0;
const types = {}, paths = {}, statusErr = {}, slow = [], siteEv = {};
for (const f of files) {
  for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let j; try { j = JSON.parse(line); } catch { continue; }
    total++;
    types[j.type || '?'] = (types[j.type || '?'] || 0) + 1;
    if (j.type === 'request') {
      const k = `${j.status} ${(j.path || '').split('?')[0]}`;
      if (j.status >= 400) statusErr[k] = (statusErr[k] || 0) + 1;
      if (typeof j.durationMs === 'number' && j.durationMs > 1500) {
        slow.push({ d: j.durationMs, s: j.status, p: (j.path || '').split('?')[0], t: new Date(j.ts).toISOString().slice(0, 16) });
      }
    } else if (j.payload?.site) {
      siteEv[`${j.type}:${j.payload.site}`] = (siteEv[`${j.type}:${j.payload.site}`] || 0) + 1;
    }
  }
}

console.log(`文件 ${files.length} 个，事件总量 ${total}`);
console.log('\n== 类型分布 ==');
for (const [k, v] of Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(String(v).padStart(6), k);
console.log('\n== 4xx/5xx Top15 ==');
for (const [k, v] of Object.entries(statusErr).sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(String(v).padStart(6), k);
console.log('\n== 慢请求 >1.5s Top12 ==');
slow.sort((a, b) => b.d - a.d);
for (const s of slow.slice(0, 12)) console.log(`${s.d}ms ${s.s} ${s.p} ${s.t}`);
console.log('\n== 站点事件分布 ==');
for (const [k, v] of Object.entries(siteEv).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(String(v).padStart(6), k);
