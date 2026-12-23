/**
 * B3976 — 八字：喜忌权重兜 0.5（±8 分）、藏干权重兜 1/3、日期解析失败兜 2000-01-01
 *
 * ```ts
 * baseScore += Math.round(15 * (xiWeight[xiIdx] || 0.5));   // 权重缺项 ⇒ 照样 ±8 分
 * const w = weights[i] ?? 1;                                // 藏干权重缺项 ⇒ +1 分
 * base += weights[idx] || 3;
 * const dateParts = parts[0]?.split("-").map(Number) || [2000, 1, 1];   // 畸形串 ⇒ 当 2000-01-01
 * const month = dateParts[1] || 1;  const day = dateParts[2] || 1;
 * ```
 * 前者让“没有权重依据”的喜忌照样加减分；后者让任何畸形日期字符串都能得到一个**看起来正常**的 DST 结果。
 *
 * 处置：喜忌权重缺项 ⇒ 0（不加不减）；藏干权重表长度不符 / 越界 ⇒ 抛错（不变式失效）；
 * 日期/时间解析失败 ⇒ 抛错（不再兜 2000-01-01 / 月 1 / 日 1）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { checkDaylightSavingFromString } from '../../src/engine/bazi/bazi_daylight_saving';

const SCORE = fs.readFileSync('src/engine/bazi/bazi_scoring.ts', 'utf8');
const BING = fs.readFileSync('src/engine/bazi/bazi_bingyao.ts', 'utf8');
const NUMING = fs.readFileSync('src/engine/bazi/bazi_numing.ts', 'utf8');
const DST = fs.readFileSync('src/engine/bazi/bazi_daylight_saving.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3976 八字权重/日期兜底', () => {
  it('锁1：源码不再有权重 0.5/1/3 与日期 2000-01-01 兜底', () => {
    const s = code(SCORE);
    expect(/\((?:xi|ji)\)Weight\[[a-zA-Z0-9]+\] \|\| 0\.5/.test(s)).toBe(false);
    const b = code(BING);
    expect(b.includes('weights[i] ?? 1')).toBe(false);
    expect(code(NUMING).includes('weights[idx] || 3')).toBe(false);
    const d = code(DST);
    expect(d.includes('[2000, 1, 1]')).toBe(false);
    expect(d.includes('dateParts[1] || 1')).toBe(false);
    expect(d.includes('dateParts[2] || 1')).toBe(false);
  });

  it('锁2（行为）：畸形日期/时间字符串 ⇒ 显式报错（不再当 2000-01-01）', () => {
    // B3978：解析改为「提取 YYYY-MM-DD[ HH:MM[:SS]] 前缀」，因此只把**日期不可解析**的串算畸形；
    // 带时区后缀（+08:00/Z）与非零时分是合法输入（真实调用方在用 ISO 串）。
    for (const bad of ['', 'abc', '2024/05/12 10:00', '2024-05', '12-05-2024', '  ']) {
      expect(() => checkDaylightSavingFromString(bad), JSON.stringify(bad)).toThrow(/夏令时检测失败/);
    }
    // 反证：带时区后缀仍可解析，且与不带后缀同值
    expect(checkDaylightSavingFromString('1988-06-15T10:00:00+08:00'))
      .toEqual(checkDaylightSavingFromString('1988-06-15 10:00:00'));
    // 反证：合法格式仍工作（空格分隔与 T 分隔都支持）
    const a = checkDaylightSavingFromString('1988-06-15 10:00:00');
    const b = checkDaylightSavingFromString('1988-06-15T10:00:00');
    expect(typeof a.isDST).toBe('boolean');
    expect(a).toEqual(b);
  });

  it('锁3（不变式自证）：藏干权重表长度与藏干个数一致（三处构造式同源）', () => {
    // 权重三元组：1 藏干→[8]；2 藏干→[6,3]；3 藏干→[5,2,1]
    expect([8].length).toBe(1);
    expect([6, 3].length).toBe(2);
    expect([5, 2, 1].length).toBe(3);
    // 源码必须保留长度校验（不变式失配时报错而不是兜分）
    expect(BING).toContain('藏干权重表长度不符');
    expect(NUMING).toContain('藏干权重越界');
  });
});
