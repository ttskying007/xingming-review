/**
 * B2223 锁：星学大成太阴出垣入垣段（L1719）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessTaiyinChuyuan } from '../../src/engine/qizheng/qizheng_fandian_shangsu';
import type { StarPosition } from '../../src/engine/types';

const mk = (name: string, palace: string, lon: number, mansion: string) =>
  ({ name, palaceName: palace, longitude: lon, mansionName: mansion, isRetrograde: false } as unknown as StarPosition);

describe('B2223 太阴出垣入垣', () => {
  it('r1 罗计夹月 → 罗计界出太阴', () => {
    const ns = assessTaiyinChuyuan({ isDaytime: true, stars: { 太阴: mk('太阴', '戌', 100, '胃'), 罗睺: mk('罗睺', '酉', 20, '昴'), 计都: mk('计都', '亥', 200, '危') } });
    expect(ns.some((n) => n.rule === '罗计界出太阴')).toBe(true);
  });
  it('r2 罗计同侧 → 无界出', () => {
    const ns = assessTaiyinChuyuan({ isDaytime: true, stars: { 太阴: mk('太阴', '戌', 100, '胃'), 罗睺: mk('罗睺', '酉', 20, '昴'), 计都: mk('计都', '酉', 50, '毕') } });
    expect(ns.some((n) => n.rule === '罗计界出太阴')).toBe(false);
  });
  it('r3 日生+水星同宫 → 日生月得辅', () => {
    const ns = assessTaiyinChuyuan({ isDaytime: true, stars: { 太阴: mk('太阴', '戌', 100, '胃'), 水星: mk('水星', '戌', 95, '娄') } });
    expect(ns.some((n) => n.rule === '日生月得辅')).toBe(true);
  });
  it('r4 夜生+罗睺同宫 → 夜生月得辅', () => {
    const ns = assessTaiyinChuyuan({ isDaytime: false, stars: { 太阴: mk('太阴', '戌', 100, '胃'), 罗睺: mk('罗睺', '戌', 105, '娄') } });
    expect(ns.some((n) => n.rule === '夜生月得辅')).toBe(true);
  });
  it('r5 日生+金星同宫（夜辅星）→ 无辅注', () => {
    const ns = assessTaiyinChuyuan({ isDaytime: true, stars: { 太阴: mk('太阴', '戌', 100, '胃'), 金星: mk('金星', '戌', 95, '娄') } });
    expect(ns.filter((n) => n.rule.includes('月得辅'))).toHaveLength(0);
  });
  it('r6 无太阴 → 空', () => {
    expect(assessTaiyinChuyuan({ isDaytime: true, stars: { 水星: mk('水星', '戌', 95, '娄') } })).toHaveLength(0);
  });
  it('r7 引语逐字', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('罗计界出太阴若登殿驾禄贵者吉居煞者凶月乃柔星有晦朔望全籍诸星辅之');
    expect(d).toContain('日生宜木水炁日夜生宜金孛计火罗在太阴之前后见最怕阴阳反背诸星失志');
  });
  it('r8 接线存续', () => {
    const p = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(p).toContain('assessTaiyinChuyuan');
    expect(p).toContain('qizhengChuyuanNotes');
  });
  it('r9 types 字段存续', () => {
    expect(readFileSync('src/engine/types.ts', 'utf-8')).toContain('qizhengChuyuanNotes?');
  });
  it('r10 前批让殿/犯殿存续', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('留守护垣');
    expect(d).toContain('克星伤宿');
  });
  it('r11 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2221_rangdian_lock.test.ts', 'utf-8')).toContain('B2221');
    expect(readFileSync('tests/engine/b2219_fandian_lock.test.ts', 'utf-8')).toContain('B2219');
  });
  it('r12 台账 B2223（七百七十八）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2223（七百七十八');
  });
  it('r13 verdict 诚实声明（吉凶细分不装）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('殿驾禄贵细分诚实不装');
  });
});
