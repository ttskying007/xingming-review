/**
 * B3963 — 皇极卦/干支五行缺表兜「土」，方位兜「中」（6 处）
 *
 * B3916 已清过 `TRIGRAM_ELEMENT[卦] || '土'` 的 26 处调用点，但**定义侧与助手侧**还有一处没清：
 * ```ts
 * // huangji_hexagrams.ts —— 64 卦静态表构建用
 * function el(trigram) { return TRIGRAM_ELEMENT[trigram] || '土'; }
 * function dir(trigram) { return TRIGRAM_DIRECTION[trigram] || '中'; }
 * // 消费侧
 * const guaElement = TRIGRAM_ELEMENT[monthHex.upperTrigram] || '土';   // 流月卦五行 → 季节修正 ±分
 * function getHexagramElement(hex) { return hex.element || TRIGRAM_ELEMENT[hex.upperTrigram] || '土'; }
 * const yearGanElem = TIANGAN_ELEM[yearGan] || '土';                   // 年干支五行 → 与卦论生克
 * const palaceElement = TRIGRAM_ELEMENT[palace] || '土';               // 六亲卦宫五行 → 纳甲爻分类
 * ```
 * 「土」是类型内合法成员：缺表时不会崩，只会平静地把一个未知五行当土去论生克/推六亲。
 *
 * 处置：全部改空串；下游（`calcMonthlySeasonalModifier` / `classifyLiuqin`）对空串本就走「不判定」；
 * 六亲纳甲爻在宫五行/爻五行未解析时不产出（而不是落「兄弟」）。
 * 同时把「64 卦静态表」变成**自证**：`el()/dir()` 不再兜底后，表里任何一个卦名拼错都会立刻变成空串 ——
 * 由本锁的全表断言直接报错（这就是"死兜底换可失败检查"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { HEXAGRAMS, TRIGRAM_ELEMENT, TRIGRAM_DIRECTION } from '../../src/engine/huangji/huangji_hexagrams';
import { getLiuqinYaoBranches } from '../../src/engine/huangji/huangji_utils';
import { analyzeHuangjiLiuqin } from '../../src/engine/huangji/huangji_liuqin';

const read = (p: string) => fs.readFileSync(p, 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

const FILES = [
  'src/engine/huangji/huangji_hexagrams.ts',
  'src/engine/huangji/huangji_monthly.ts',
  'src/engine/huangji/huangji_tiyong.ts',
  'src/engine/huangji/huangji_utils.ts',
  'src/engine/huangji/huangji_clause_matcher.ts',
] as const;

describe('B3963 皇极五行/方位缺表兜底', () => {
  it('锁1：五个文件代码里不再有五行/方位兜「土/中」', () => {
    for (const f of FILES) {
      const c = code(read(f));
      expect(c.includes("|| '土'"), `${f} 仍兜土`).toBe(false);
      expect(c.includes('|| "土"'), `${f} 仍兜土(双引号)`).toBe(false);
      expect(c.includes("|| '中'"), `${f} 仍兜中宫`).toBe(false);
    }
  });

  it('锁2（自证）：64 卦静态表五行/方位全部可解析（拼错卦名会立刻红在这里）', () => {
    expect(HEXAGRAMS.length).toBe(64);
    const badEl = HEXAGRAMS.filter((g) => !g.element || !TRIGRAM_ELEMENT[g.upperTrigram]);
    const badDir = HEXAGRAMS.filter((g) => !g.direction || !TRIGRAM_DIRECTION[g.upperTrigram]);
    expect(badEl.map((g) => g.name)).toEqual([]);
    expect(badDir.map((g) => g.name)).toEqual([]);
    // 每一卦的体/用五行都必须是五行之一（不是空串）
    const WUXING = ['金', '木', '水', '火', '土'];
    for (const g of HEXAGRAMS) {
      expect(WUXING.includes(g.element), `${g.name} 体五行=${g.element}`).toBe(true);
      expect(WUXING.includes(g.auxiliaryElement ?? ''), `${g.name} 用五行=${g.auxiliaryElement}`).toBe(true);
    }
  });

  it('锁3：六亲纳甲爻 —— 卦名查不到 ⇒ 不产出（不再兜土后落「兄弟」）', () => {
    expect(getLiuqinYaoBranches('这不是卦名', '兄弟')).toEqual([]);
    // 反证：合法卦仍有爻
    const real = HEXAGRAMS[0].name;
    expect(getLiuqinYaoBranches(real, '父母').length).toBeGreaterThan(0);
  });

  it('锁4（反证）：合法卦的四亲五行仍完整（功能没被关掉）', () => {
    const r = analyzeHuangjiLiuqin(HEXAGRAMS[0].name);
    expect(r.liuqin.length).toBe(5);
    for (const item of r.liuqin) expect(['金', '木', '水', '火', '土']).toContain(item.element);
  });
});
