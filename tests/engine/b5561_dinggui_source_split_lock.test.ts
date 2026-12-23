/** B5561 —— 定贵局 22 同名格的来源分布：8 定贵局 / 14 其它篇（不是串篇） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

const ext = JSON.parse(fs.readFileSync('tests/fixtures/oracle_ziwei/dinggui_names.json', 'utf8')) as { names: string[]; aliases?: Record<string, string> };
const byName = new Map(ZIWEI_PATTERNS.map((p) => [p.name, p]));
const covered = ext.names.filter((n) => byName.has(n) || (ext.aliases?.[n] && byName.has(ext.aliases[n])) || n === '明禄暗禄');

const sourceOf = (n: string) => (ext.aliases?.[n] ? byName.get(ext.aliases[n])?.source : byName.get(n)?.source) ?? '';
const sameName = ext.names.filter((n) => byName.has(n));
const split = new Map<string, number>();
for (const n of sameName) split.set(sourceOf(n), (split.get(sourceOf(n)) ?? 0) + 1);

describe('B5561 定贵局来源分布', () => {
  it('① 22 条覆盖中，8 条标定贵局、14 条标其它篇', () => {
    expect(covered.length).toBe(25);
    expect(sameName.length).toBe(22);
    expect(split.get('《紫微斗数全书·定贵局》')).toBe(8);
    expect([...split.entries()].filter(([s]) => !s.includes('定贵局')).reduce((a, [, n]) => a + n, 0)).toBe(14);
  });
  it('② 其它篇来源在已知清单内，且无空来源', () => {
    const known = ['《太微赋》', '《紫微斗数全书》', '《诸星问答论》', '《诸星问答论》（待核）', '《紫微斗数全书·论立命行限宫歌》'];
    for (const [s, n] of split) {
      if (s.includes('定贵局')) continue;
      expect(known, `未知来源 ${s}（${n} 条）`).toContain(s);
    }
    expect([...split.keys()].some((s) => s === '')).toBe(false);
  });
  it('③ 来源分布文档存在且计数一致', () => {
    const doc = fs.readFileSync('docs/定贵局来源分布_20261205.md', 'utf8');
    expect(doc).toContain('| `《紫微斗数全书·定贵局》` | **8** |');
    expect(doc).toContain('| `《太微赋》` | **6** |');
    expect(doc).toContain('| `《紫微斗数全书》` | **5** |');
  });
});
