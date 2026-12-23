/**
 * B2215 锁：星学大成得令线四季判据
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessDeling } from '../../src/engine/qizheng/qizheng_deling';
import type { StarPosition } from '../../src/engine/types';

const mk = (name: string, palace: string, retro = false) =>
  ({ name, palaceName: palace, isRetrograde: retro } as unknown as StarPosition);
const base = { isDaytime: true, mingGongName: '卯' };
const bazi = (zhi: string) => ({ month: { zhi } }) as any;
const rules = (ns: { rule: string }[]) => ns.map((n) => n.rule);

describe('B2215 得令线', () => {
  it('r1 春金土同入命宫 → 金土参差逆乱', () => {
    expect(rules(assessDeling({ ...base, bazi: bazi('卯'), stars: { 金星: mk('金星', '卯'), 土星: mk('土星', '卯') } }))).toEqual(['金土参差逆乱']);
  });
  it('r2 春土独入 → 春土培木', () => {
    expect(rules(assessDeling({ ...base, bazi: bazi('寅'), stars: { 土星: mk('土星', '卯') } }))).toEqual(['春土培木']);
  });
  it('r3 夏金水同入 → 金水相合反逆', () => {
    expect(rules(assessDeling({ ...base, bazi: bazi('午'), stars: { 金星: mk('金星', '卯'), 水星: mk('水星', '卯') } }))).toEqual(['金水相合反逆']);
  });
  it('r4 夏金独入 → 夏金废弃', () => {
    expect(rules(assessDeling({ ...base, bazi: bazi('未'), stars: { 金星: mk('金星', '卯') } }))).toEqual(['夏金废弃']);
  });
  it('r5 秋火逆入 → 秋火逆金为祸', () => {
    expect(rules(assessDeling({ ...base, bazi: bazi('酉'), stars: { 火星: mk('火星', '卯', true) } }))).toEqual(['秋火逆金为祸']);
  });
  it('r6 秋火顺行 → 无注记', () => {
    expect(assessDeling({ ...base, bazi: bazi('酉'), stars: { 火星: mk('火星', '卯', false) } })).toHaveLength(0);
  });
  it('r7 冬夜水星入命 → 孤寒', () => {
    expect(rules(assessDeling({ isDaytime: false, mingGongName: '卯', bazi: bazi('子'), stars: { 水星: mk('水星', '卯') } }))).toEqual(['冬水夜见孤寒']);
  });
  it('r8 无 bazi → 空（诚实不判）', () => {
    expect(assessDeling({ ...base, stars: {} })).toHaveLength(0);
  });
  it('r9 引语逐字+接线存续', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_deling.ts', 'utf-8');
    expect(d).toContain('一看命须要看得令为如春木夏火秋金冬水土则寄旺四季为令');
    expect(d).toContain('只怕金土参差是为逆乱伐上祸由斯发主为凶厄');
    expect(d).toContain('若水星夜见以之用事其人必孤寒');
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('assessDeling');
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('qizhengDelingNotes');
  });
  it('r10 台账 B2215（七百七十）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2215（七百七十');
  });
});
