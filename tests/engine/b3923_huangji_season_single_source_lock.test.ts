/**
 * B3923 — 皇极「时令修正」收敛为单一真源
 *
 * B3922 的后续：两份同名 `calcSeasonalModifier`（engine / dayun）已经都改对了，
 * 但只要还留两份，下一次改算法必然又会"修一处、漏一处"（B3865 → B3922 的老路）。
 * 本批把实现搬到 `huangji_season.ts`，两个消费方改为 import；本锁保证它不会被复制回去。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calcSeasonalModifier, seasonElementForMonth } from '../../src/engine/huangji/huangji_season.ts';

const ENGINE = fs.readFileSync('src/engine/huangji/huangji_engine.ts', 'utf8');
const DAYUN = fs.readFileSync('src/engine/huangji/huangji_dayun.ts', 'utf8');

describe('B3923 时令修正单一真源', () => {
  it('锁1：全仓只有一份 function calcSeasonalModifier（在 huangji_season.ts）', () => {
    const hits: string[] = [];
    for (const f of fs.readdirSync('src/engine/huangji')) {
      if (!f.endsWith('.ts')) continue;
      const src = fs.readFileSync(`src/engine/huangji/${f}`, 'utf8');
      if (/function calcSeasonalModifier\s*\(/.test(src)) hits.push(f);
    }
    expect(hits).toEqual(['huangji_season.ts']);
    for (const src of [ENGINE, DAYUN]) {
      expect(src).toContain("from './huangji_season'");
      expect(/function calcSeasonalModifier\s*\(/.test(src)).toBe(false);
    }
  });

  it('锁2：行为按 B3865 口径（越界 ⇒ 0；同气 +8；生 +4；克 −4 / −2）', () => {
    expect(seasonElementForMonth(5)).toBe('土');
    expect(seasonElementForMonth(13)).toBeUndefined();
    expect(calcSeasonalModifier('土', 5)).toBe(8);   // 同气
    expect(calcSeasonalModifier('金', 5)).toBe(4);   // 土生金
    expect(calcSeasonalModifier('水', 5)).toBe(-4);  // 土克水
    expect(calcSeasonalModifier('木', 5)).toBe(-2);  // 木克土
    expect(calcSeasonalModifier('土', 0)).toBe(0);   // 越界
    expect(calcSeasonalModifier('土', Number.NaN)).toBe(0);
    expect(calcSeasonalModifier('土', 13)).toBe(0);
  });

  it('锁3：12 个月全部落在五行上（表没有空洞）', () => {
    for (let m = 1; m <= 12; m += 1) {
      expect(['木', '火', '土', '金', '水']).toContain(seasonElementForMonth(m));
    }
  });
});
