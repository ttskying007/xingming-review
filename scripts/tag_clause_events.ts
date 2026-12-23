/**
 * 一次性脚本：为神数条文库打事件标签（关键词匹配 → EventType）
 *
 * 产出：
 * - 铁板：src/engine/tieban/tieban_clause_events.ts（全部条文）
 * - 邵子：src/engine/shaozi/shaozi_clause_events.ts（全部条文）
 * - 皇极：src/engine/huangji/huangji_clause_events.ts（皇极天书区段 14001-20143）
 * - 大定：src/engine/dading/dading_clause_events.ts（占位：大定条文在交付包表中，标记待接入）
 *
 * 用法：npx tsx scripts/tag_clause_events.ts
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllTiebanClauses } from '../src/engine/tieban/tieban_clause_index.ts';
import { getAllShaoziClauses } from '../src/engine/shaozi/shaozi_clause_index.ts';

type EventType =
  | 'MARRIAGE_FORMATION' | 'MARRIAGE_CONFLICT' | 'PREGNANCY_SIGNAL' | 'BIRTH_SIGNAL'
  | 'CAREER_RISE' | 'CAREER_BLOCK' | 'WEALTH_GAIN' | 'WEALTH_LOSS'
  | 'PROPERTY_EVENT' | 'PARENT_EVENT' | 'SIBLING_EVENT' | 'HEALTH_EVENT'
  | 'MIGRATION_EVENT' | 'LEGAL_CONFLICT' | 'EXAM_CERTIFICATION' | 'REPUTATION_EVENT'
  | 'OTHER_EVENT';

export { tagClauseText } from '../src/engine/common/event_keyword_rules.ts';
// 兼容脚本内引用
import { tagClauseText } from '../src/engine/common/event_keyword_rules.ts';

function writeMap(file: string, exportName: string, map: Record<number, string[]>, note: string): void {
  const content = `// 自动生成：scripts/tag_clause_events.ts（关键词事件打标）\n// ${note}\nimport type { EventType } from '../types';\nexport const ${exportName}: Record<number, EventType[]> = ${JSON.stringify(map)};\n`;
  writeFileSync(resolve(file), content, 'utf-8');
}

console.log('=== 铁板神数 ===');
const tb = getAllTiebanClauses();
const tbMap: Record<number, string[]> = {};
for (const c of tb) {
  const tags = tagClauseText(c.clause);
  if (tags.length > 0) tbMap[c.id] = tags;
}
writeMap('src/engine/tieban/tieban_clause_events.ts', 'tiebanClauseEvents', tbMap, `铁板 ${tb.length} 条 → 打标 ${Object.keys(tbMap).length}`);
console.log(`铁板 ${tb.length} 条 → 打标 ${Object.keys(tbMap).length}`);

console.log('=== 邵子神数 ===');
const sz = getAllShaoziClauses();
const szMap: Record<number, string[]> = {};
for (const c of sz) {
  const tags = tagClauseText(c.clause);
  if (tags.length > 0) szMap[c.id] = tags;
}
writeMap('src/engine/shaozi/shaozi_clause_events.ts', 'shaoziClauseEvents', szMap, `邵子 ${sz.length} 条 → 打标 ${Object.keys(szMap).length}`);
console.log(`邵子 ${sz.length} 条 → 打标 ${Object.keys(szMap).length}`);

console.log('=== 皇极经世（天书区段 14001-20143） ===');
const hj = tb.filter(c => c.id >= 14001 && c.id <= 20143);
const hjMap: Record<number, string[]> = {};
for (const c of hj) {
  const tags = tagClauseText(c.clause);
  if (tags.length > 0) hjMap[c.id] = tags;
}
writeMap('src/engine/huangji/huangji_clause_events.ts', 'huangjiClauseEvents', hjMap, `皇极天书 ${hj.length} 条 → 打标 ${Object.keys(hjMap).length}`);
console.log(`皇极天书 ${hj.length} 条 → 打标 ${Object.keys(hjMap).length}`);

console.log('=== 大定神数（交付包表数据，打标待接入） ===');
const ddMap: Record<number, string[]> = {};
writeMap('src/engine/dading/dading_clause_events.ts', 'dadingClauseEvents', ddMap, '大定条文在交付包数据表（dading_tieban），打标待接入数据源后补充');
console.log('大定 → 占位文件已建（0 条，待数据接入）');

console.log('\n✅ 打标完成');