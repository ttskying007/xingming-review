/**
 * B3958 — 七政四余：星曜五行查不到就按「木」，直接进恩用仇难与限运吉凶
 *
 * `qizheng_liunian_engine.ts` 里 **7 处** `STAR_ELEMENTS_MAP[星] || "木"`：
 * 命度主/限主/进步命度主的五行若查不到，就按**木**参与生克（生我/克我/我克）与恩用仇难转换，
 * 于是"限运吉凶"里会出现一整套基于"木"的判断。
 *
 * 处置：统一入口 `starElementOf()`（查不到 ⇒ 空串，与 B3865/B3916 口径一致），7 处全部改走它。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf8');
const CODE = SRC.split(String.fromCharCode(10))
  .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*'))
  .join(String.fromCharCode(10));

describe('B3958 七政星曜五行', () => {
  it('锁1：代码里不再有「查表后兜木」的写法（单双引号都算）', () => {
    const bad = CODE.split(String.fromCharCode(10)).filter(
      (l) => l.includes('STAR_ELEMENTS_MAP[') && (l.includes('|| "木"') || l.includes("|| '木'")),
    );
    expect(bad).toEqual([]);
  });

  it('锁2：统一入口存在且空值 ⇒ 空串', () => {
    expect(SRC).toContain('function starElementOf(');
    expect(SRC).toContain("if (!star) return '';");
  });

  it('锁3：至少 7 处调用点改走统一入口（功能没被顺手关掉）', () => {
    const calls = SRC.split(String.fromCharCode(10)).filter((l) => l.includes('starElementOf(') && !l.includes('function')).length;
    expect(calls).toBeGreaterThanOrEqual(7);
  });
});
