/**
 * B2221 锁：星学大成太阴让殿（L1717）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessRangdian } from '../../src/engine/qizheng/qizheng_fandian_shangsu';
import type { StarPosition } from '../../src/engine/types';

const mk = (name: string, palace: string, lon: number, mansion: string, retro = false) =>
  ({ name, palaceName: palace, longitude: lon, mansionName: mansion, isRetrograde: retro } as unknown as StarPosition);

describe('B2221 太阴让殿', () => {
  it('r1 月柳+金星翼 → 太阴让殿（中性）', () => {
    const ns = assessRangdian({ mingGongName: '子', stars: { 太阴: mk('太阴', '午', 110, '柳'), 金星: mk('金星', '巳', 160, '翼') } });
    expect(ns[0]?.rule).toBe('太阴让殿');
  });
  it('r2 月柳+水星张 → 留守护垣', () => {
    const ns = assessRangdian({ mingGongName: '子', stars: { 太阴: mk('太阴', '午', 110, '柳'), 水星: mk('水星', '午', 118, '张') } });
    expect(ns[0]?.rule).toBe('留守护垣');
  });
  it('r3 月翼+罗睺张 → 让殿受欺', () => {
    const ns = assessRangdian({ mingGongName: '子', stars: { 太阴: mk('太阴', '巳', 160, '翼'), 金星: mk('金星', '午', 110, '柳'), 罗睺: mk('罗睺', '午', 118, '张') } });
    expect(ns[0]?.rule).toBe('让殿受欺');
  });
  it('r4 月鬼（非让殿位）→ 空', () => {
    expect(assessRangdian({ mingGongName: '子', stars: { 太阴: mk('太阴', '未', 130, '鬼'), 金星: mk('金星', '巳', 160, '翼') } })).toHaveLength(0);
  });
  it('r5 月柳+土星翼（非金水）→ 空', () => {
    expect(assessRangdian({ mingGongName: '子', stars: { 太阴: mk('太阴', '午', 110, '柳'), 土星: mk('土星', '巳', 160, '翼') } })).toHaveLength(0);
  });
  it('r6 无太阴 → 空', () => {
    expect(assessRangdian({ mingGongName: '子', stars: { 金星: mk('金星', '巳', 160, '翼') } })).toHaveLength(0);
  });
  it('r7 引语逐字', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('如太阴度柳星二度之间诸星在翼轸之类独让张宿在中');
    expect(d).toContain('谓之一星朝后谓之留守护垣此至吉也');
    expect(d).toContain('不谓朝后谓让殿受欺此凶格也');
  });
  it('r8 接线存续', () => {
    const p = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(p).toContain('assessRangdian');
    expect(p).toContain('qizhengRangdianNotes');
  });
  it('r9 types 字段存续', () => {
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('qizhengRangdianNotes?');
  });
  it('r10 前批犯殿伤宿存续', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8')).toContain('克星伤宿');
  });
  it('r11 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2219_fandian_lock.test.ts', 'utf-8')).toContain('B2219');
  });
  it('r12 台账 B2221（七百七十六）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2221（七百七十六');
  });
});
