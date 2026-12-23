/**
 * B5333 —— 引擎生成的「方向一致性」文案把枚举/系统 id 印给读者：
 * `八字(positive)与大定(negative)`、`bazi/ziwei判定为吉，tieban/shaozi判定为凶`。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor.ts';

describe('B5333 方向/系统名中文化', () => {
  it('真报告：不再出现 (positive/negative/neutral) 与 bazi/ziwei/… 判定句', () => {
    const report = compileFullReport('1990-05-12 10:30', 116.4, 39.9, {}, 'Asia/Shanghai', 'male');
    const strings: string[] = [];
    const walk = (v: unknown) => {
      if (typeof v === 'string') strings.push(v);
      else if (v && typeof v === 'object') for (const x of Object.values(v as Record<string, unknown>)) walk(x);
    };
    walk(report);
    expect(strings.filter((s) => /\((positive|negative|neutral)\)/.test(s))).toEqual([]);
    expect(strings.filter((s) => /\b(bazi|ziwei|tieban|shaozi|qizheng)\b/.test(s) && /判定为吉|方向性矛盾/.test(s))).toEqual([]);
    expect(strings.some((s) => /方向不一致/.test(s) && /八字\(吉\)/.test(s))).toBe(true);
    expect(strings.some((s) => /判定为吉/.test(s) && /八字\/紫微/.test(s))).toBe(true);
  }, 120_000);
});
