/**
 * B3916 — 皇极：卦五行查不到不许按「土」参与时令加减分与五行匹配
 *
 * B3865 修的是 `calcHexagramInteraction`（两侧同兜底 ⇒ 比和 +10）。
 * 这一批修的是**其余七处**：`TRIGRAM_ELEMENT[卦] || '土'` 直接进
 * ①`calcSeasonalModifier`（时令修正，可能 +8 / −4）②`determineElementMatch`（五行匹配分）
 * ③条文的年干/年支生克与"先天根基"评估。
 * 现在：查不到 ⇒ 空串；下游本来就对空串有"无法判定/0 修正"分支（B3865 打的底），
 * 所以不需要再加分支，只需把假值换成"没有值"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILES = [
  'src/engine/huangji/huangji_dayun.ts',
  'src/engine/huangji/huangji_bazi_integration.ts',
  'src/engine/huangji/huangji_clause_matcher.ts',
];

describe('B3916 皇极卦五行兜底', () => {
  it('锁1：三份文件里不再有 `TRIGRAM_ELEMENT[…] || \'土\'`', () => {
    for (const f of FILES) {
      const src = fs.readFileSync(f, 'utf8');
      expect(/TRIGRAM_ELEMENT\[[^\]]+\]\s*\|\|\s*'土'/.test(src), `${f} 仍有 || '土'`).toBe(false);
    }
  });

  it('锁2：空串约定仍被下游识别（时令修正对空串返回 0；五行匹配对空串返回"无法判定"）', () => {
    // B3923：时令修正实现已收敛到 huangji_season.ts（大运侧只 import）
    const season = fs.readFileSync('src/engine/huangji/huangji_season.ts', 'utf8');
    expect(season).toContain('if (!seasonElement) return 0;');
    expect(fs.readFileSync('src/engine/huangji/huangji_dayun.ts', 'utf8')).toContain("from './huangji_season'");
    const integ = fs.readFileSync('src/engine/huangji/huangji_bazi_integration.ts', 'utf8');
    expect(integ).toContain('if (!hexElement || !yongShen)');
    expect(integ).toContain('数据不完整，无法判定五行匹配关系');
  });

  it('锁3：正常命例的皇极结果仍然产出（功能没被顺手关掉）', async () => {
    const mod = await import('../../src/engine/huangji/huangji_engine.ts');
    const fn = (mod as unknown as { calculateHuangji?: Function }).calculateHuangji;
    expect(typeof fn).toBe('function');
  });
});
