/**
 * B2219 锁：星学大成犯殿伤宿（L1715）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessFandian } from '../../src/engine/qizheng/qizheng_fandian_shangsu';
import type { StarPosition } from '../../src/engine/types';

const mk = (name: string, palace: string, lon: number, mansion: string, retro = false) =>
  ({ name, palaceName: palace, longitude: lon, mansionName: mansion, isRetrograde: retro } as unknown as StarPosition);
const base = { mingGongName: '丑' };
const cnt = (ns: { rule: string }[], rule: string) => ns.filter((n) => n.rule === rule).length;

describe('B2219 犯殿伤宿', () => {
  it('r1 罗睺占昴 → 罗计犯殿', () => {
    expect(cnt(assessFandian({ ...base, stars: { 太阴: mk('太阴', '戌', 40, '胃'), 罗睺: mk('罗睺', '酉', 20, '昴') } }), '罗计犯殿')).toBe(1);
  });
  it('r2 计都占张 → 犯殿（日月之宿四宿口径）', () => {
    expect(cnt(assessFandian({ ...base, stars: { 太阴: mk('太阴', '戌', 40, '胃'), 计都: mk('计都', '午', 105, '张') } }), '罗计犯殿')).toBe(1);
  });
  it('r3 罗睺占奎（非日月宿）→ 无犯殿', () => {
    expect(cnt(assessFandian({ ...base, stars: { 太阴: mk('太阴', '戌', 40, '胃'), 罗睺: mk('罗睺', '戌', 355, '奎') } }), '罗计犯殿')).toBe(0);
  });
  it('r4 太阴度胃+立命丑+木星在月前 → 克星伤宿', () => {
    expect(cnt(assessFandian({ ...base, stars: { 太阴: mk('太阴', '戌', 40, '胃'), 木星: mk('木星', '亥', 60, '室') } }), '克星伤宿')).toBe(1);
  });
  it('r5 木星逆行 → verdict 含退度尤凶', () => {
    const ns = assessFandian({ ...base, stars: { 太阴: mk('太阴', '戌', 40, '胃'), 木星: mk('木星', '亥', 60, '室', true) } });
    const n = ns.find((x) => x.rule === '克星伤宿');
    expect(n?.verdict).toContain('退度尤凶');
  });
  it('r6 木星在月后 → 无伤宿', () => {
    expect(cnt(assessFandian({ ...base, stars: { 太阴: mk('太阴', '戌', 40, '胃'), 木星: mk('木星', '戌', 200, '柳') } }), '克星伤宿')).toBe(0);
  });
  it('r7 立命寅（宫主木）→ 无伤宿', () => {
    expect(cnt(assessFandian({ mingGongName: '寅', stars: { 太阴: mk('太阴', '戌', 40, '胃'), 木星: mk('木星', '亥', 60, '室') } }), '克星伤宿')).toBe(0);
  });
  it('r8 无太阴 → 空', () => {
    expect(assessFandian({ ...base, stars: { 木星: mk('木星', '亥', 60, '室') } })).toHaveLength(0);
  });
  it('r9 引语逐字', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('如太阴度胃而罗计占昴毕二宿昴毕日月也天之日月人之君后罗计乃黒道狂暴之星犯其日月');
    expect(d).toContain('如太阴在胃立命在子丑木星在月前身命皆系乎土木将来伤之退度尤凶主为人犷狼愚执');
  });
  it('r10 接线存续', () => {
    const p = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(p).toContain('assessFandian');
    expect(p).toContain('qizhengFandianNotes');
  });
  it('r11 前批从阳/侵阳存续', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_deling.ts', 'utf-8')).toContain('令星侵阳');
  });
  it('r12 台账 B2219（七百七十四）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2219（七百七十四');
  });
});
