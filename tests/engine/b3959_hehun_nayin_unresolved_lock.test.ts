/**
 * B3959 — 八字合婚：日柱/年柱纳音五行查不到就按「土」，两侧都落土 ⇒ 判「纳音比和 13 分」
 *
 * 旧写法 `NAYIN_ELEMENT[day.ganzhi] || "土"`（日柱两处）与 `|| "土"`（年柱两处）：
 * · 日柱：两侧都未解析时 `elementRelation('土','土')` 恒为「比和」⇒ 直接判 **13 分**「性趣相近」；
 * · 年柱：同样落土 ⇒ 再加 2 分（上限 15）。
 *
 * 处置：一律空串；日柱任一未解析 ⇒ 返回「不作判定（不计分）」；年柱任一未解析 ⇒ 跳过这 2 分。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/bazi/bazi_hehun.ts', 'utf8');
const CODE = SRC.split(String.fromCharCode(10))
  .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*'))
  .join(String.fromCharCode(10));

describe('B3959 合婚纳音兜底', () => {
  it('锁1：代码里不再有 `NAYIN_ELEMENT[..] || "土"`', () => {
    expect(CODE.includes('NAYIN_ELEMENT[') && CODE.includes('|| "土"')).toBe(false);
    const bad = CODE.split(String.fromCharCode(10)).filter((l) => l.includes('NAYIN_ELEMENT[') && l.includes('|| "'));
    expect(bad).toEqual([]);
  });

  it('锁2：日柱未解析 ⇒ 明确"不作判定（不计分）"且 score 0', () => {
    expect(SRC).toContain('日柱纳音五行未解析，纳音合婚不作判定（不计分）');
    expect(SRC).toContain('score: 0 }');
  });

  it('锁3：年柱辅助分有双条件守卫（不按土比和加分）', () => {
    expect(SRC).toContain('if (nyYear1 && nyYear2) {');
    expect(SRC).toContain('const nyYear1 = NAYIN_ELEMENT[p1.year.ganzhi] ?? "";');
  });
});
