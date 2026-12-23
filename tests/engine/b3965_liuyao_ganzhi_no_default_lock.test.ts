/**
 * B3965 — 六爻/八字干支：非法入参起出「坤为地」、缺表五行兜木/土、六亲落「兄弟」
 *
 * ```ts
 * // liuyao castByNumber：NaN % 8 = NaN ⇒ falsy ⇒ 8 ⇒ 坤卦
 * const upperIdx = num1 % 8 || 8;
 * const upperName = xiantianMap[upperIdx] || "坤";
 * // 装卦六亲
 * const yaoElement = FIVE_ELEMENTS[diZhi] || "土";
 * function getLiuQin(a, b) { … return "兄弟"; }        // 未解析 ⇒ 兄弟（比和）
 * // bazi createPillar
 * elementGan: FIVE_ELEMENTS[gan] || "木",               // 未知干支 ⇒ 木，面板直接显示「X（木）」
 * ```
 * 六亲的「兄弟」尤其危险：未知五行被当成「与我同类」，六爻判卦里比和是明确的结论。
 *
 * 处置：入参先验（非正整数 ⇒ 显式抛错）；先天索引越界 ⇒ 抛错（不再兜坤）；
 * 爻五行缺表 ⇒ 空串，`getLiuQin` 任一侧空 ⇒ 「未定」；干支五行缺表 ⇒ 空串（显示层已有 `|| ''`）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { castByNumber, castByTime } from '../../src/engine/liuyao/liuyao_engine';
import { createPillar } from '../../src/engine/bazi/ganzhi';

const SRC = fs.readFileSync('src/engine/liuyao/liuyao_engine.ts', 'utf8');
const GANZHI = fs.readFileSync('src/engine/bazi/ganzhi.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3965 六爻/干支兜底', () => {
  it('锁1：源码不再有 坤/土/木 的兜底写法', () => {
    const c = code(SRC);
    expect(c.includes('xiantianMap[upperIdx] || "坤"')).toBe(false);
    expect(c.includes('xiantianMap[lowerIdx] || "坤"')).toBe(false);
    expect(c.includes('FIVE_ELEMENTS[diZhi as keyof typeof FIVE_ELEMENTS] || "土"')).toBe(false);
    expect(c).toContain('if (!palaceElement || !yaoElement) return "未定";');
    const g = code(GANZHI);
    expect(g.includes('FIVE_ELEMENTS[gan as keyof typeof FIVE_ELEMENTS] || "木"')).toBe(false);
    expect(g.includes('FIVE_ELEMENTS[zhi as keyof typeof FIVE_ELEMENTS] || "木"')).toBe(false);
  });

  it('锁2（行为）：非法数字入参 ⇒ 显式抛错（不再起出坤为地）', () => {
    for (const [a, b] of [[NaN, 8], [5, NaN], [0, 8], [-3, 8], [1.5, 8], [Infinity, 8]] as const) {
      expect(() => castByNumber(a, b), `num1=${a} num2=${b}`).toThrow(/数字起卦失败/);
    }
    // 合法入参仍正常
    const c = castByNumber(5, 8);
    expect(c.upperTrigram).toBeTruthy();
    expect(c.lowerTrigram).toBeTruthy();
  });

  it('锁3（行为）：正常起卦的六亲仍是五类之一（没被「未定」污染）', () => {
    const c = castByNumber(5, 8);
    const OK = ['兄弟', '父母', '子孙', '官鬼', '妻财'];
    for (const yao of c.yaoLines) {
      expect(OK).toContain(yao.liuQin);
      expect(yao.diZhi).toBeTruthy();
    }
    const t = castByTime(new Date('2024-05-12T10:00:00+08:00'));
    for (const yao of t.yaoLines) expect(OK).toContain(yao.liuQin);
  });

  it('锁4：createPillar 未知干支五行 ⇒ 空串（不再伪造木）', () => {
    const p = createPillar('甲', '子');
    expect(p.elementGan).toBe('木');
    expect(p.elementZhi).toBe('水');
    const bad = createPillar('X', 'Y');
    expect(bad.elementGan).toBe('');
    expect(bad.elementZhi).toBe('');
  });
});
