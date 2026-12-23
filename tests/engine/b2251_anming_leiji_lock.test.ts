/**
 * B2251 锁：十二宫安命论·发明云乐忌曜（子宫/丑宫）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessAnmingLeiji } from '../../src/engine/qizheng/qizheng_anming_leiji';
import type { StarPosition } from '../../src/engine/types';

const sp = (deg: number) => ({ longitude: deg, sign: '子', degreeInSign: 0, isRetrograde: false, speed: 0, house: 1 } as unknown as StarPosition);
const go = (o: object) => assessAnmingLeiji(o as never);

describe('B2251 发明云乐忌曜（L1960/L1962）', () => {
  it('r1 子宫命火星→子宫火罗乐曜', () => {
    expect(go({ stars: { 火星: sp(0) }, mingGongName: '子' }).map((n) => n.rule)).toContain('子宫火罗乐曜');
  });
  it('r2 子宫命罗睺→乐曜', () => {
    expect(go({ stars: { 罗睺: sp(0) }, mingGongName: '子' }).some((n) => n.rule === '子宫火罗乐曜')).toBe(true);
  });
  it('r3 子宫命木星→子宫木炁忌曜', () => {
    expect(go({ stars: { 木星: sp(0) }, mingGongName: '子' }).map((n) => n.rule)).toContain('子宫木炁忌曜');
  });
  it('r4 子宫命紫气→忌曜', () => {
    expect(go({ stars: { 紫气: sp(0) }, mingGongName: '子' }).some((n) => n.rule === '子宫木炁忌曜')).toBe(true);
  });
  it('r5 丑宫命金星→丑宫金火罗喜曜', () => {
    expect(go({ stars: { 金星: sp(0) }, mingGongName: '丑' }).map((n) => n.rule)).toContain('丑宫金火罗喜曜');
  });
  it('r6 丑宫命太阳→丑宫太阳木炁忌曜', () => {
    expect(go({ stars: { 太阳: sp(0) }, mingGongName: '丑' }).map((n) => n.rule)).toContain('丑宫太阳木炁忌曜');
  });
  it('r7 余宫不判（子丑限定，余宫待后续批次）', () => {
    expect(go({ stars: { 火星: sp(0), 金星: sp(0) }, mingGongName: '卯' }).length).toBe(0);
  });
});

describe('B2251 接线与落账存续', () => {
  it('r8 processor 接线 + types 字段', () => {
    const p = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(p).toContain('assessAnmingLeiji');
    expect(p).toContain('qizhengAnmingLeijiNotes');
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('qizhengAnmingLeijiNotes');
  });
  it('r9 台账 B2251（八百〇六）落账+诚实登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2251（八百〇六');
    expect(led).toContain('无化曜系统');
    expect(led).toContain('异域互补');
  });
  it('r10 查重存续（取用歌不回退）', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_shiergong_quyong_minghai.ts', 'utf-8')).toContain('子宫安命');
    expect(readFileSync('tests/engine/b2249_butian_tongguan_lock.test.ts', 'utf-8')).toContain('B2249');
  });
});
