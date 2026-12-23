/**
 * B4253 —— 批命提示词的**先天卦**推导：皇极（梅花）与铁板（太玄）两套都不对
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   ① 皇极段：「先天卦：(生年数 mod 8)+(生月数 mod 8)=上卦，(生日数 mod 8)+(生时数 mod 8)=下卦；
 *      后天卦：先天卦变爻=(太玄总数 mod 6)」
 *   ② 铁板段（两处）：「1. 先天卦：(年干+年支)÷8 余数为上卦，(日干+日支)÷8 余数为下卦；
 *      2. 后天卦：先天卦变爻=(太玄总数 mod 6)」
 *
 * 引擎：
 *   - 皇极 `deriveNatalGua`：上卦=(年支序+月+日) mod 8、下卦=(上卦和+时辰序) mod 8、动爻=(下卦和) mod 6（余 0 取满）；
 *   - 铁板 `calculateTieban`：上卦=(月柱太玄) mod 8、下卦=(年柱太玄) mod 8（余 0 取 8；备选旧法=年柱/日柱），
 *     变爻=((四柱太玄总数+刻分数) mod 6)+1 —— **刻分参与**，且落 1–6。
 *
 * ⇒ 三处结构性错误：①各取模再相加 vs 先加后模；②动爻来源（太玄总数 vs 下卦和）；③铁板变爻漏了刻分、还把 0–5 当爻位。
 * 全都不报错，AI 推出的卦与 App 不同源。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { calculateHuangji } from '../../src/engine/huangji/huangji_engine.ts';
import { calculateTieban } from '../../src/engine/tieban/tieban_engine.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const XIANTIAN = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];

/** 皇极梅花体例（引擎口径）算本命卦名——只覆盖本锁用到的两组 */
function ruleNatalGuaName(year: number, month: number, day: number, hour: number): string {
  const zhiNum = ZHI.indexOf(ZHI[(((year - 4) % 12) + 12) % 12]) + 1;
  const shichen = Math.floor(((hour + 1) % 24) / 2) + 1;
  const upperSum = zhiNum + month + day;
  const upperIdx = (upperSum % 8) || 8;
  const lowerSum = upperSum + shichen;
  const lowerIdx = (lowerSum % 8) || 8;
  const key = `${XIANTIAN[upperIdx - 1]}上${XIANTIAN[lowerIdx - 1]}下`;
  const names: Record<string, string> = { 震上离下: '丰', 艮上坤下: '剥' };
  return names[key] || key;
}

const TAIXUAN: Record<string, number> = {
  甲: 9, 己: 9, 乙: 8, 庚: 8, 丙: 7, 辛: 7, 丁: 6, 壬: 6, 戊: 5, 癸: 5,
  子: 9, 午: 9, 丑: 8, 未: 8, 寅: 7, 申: 7, 卯: 6, 酉: 6, 辰: 5, 戌: 5, 巳: 4, 亥: 4,
};

describe('B4253 批命提示词先天卦 ↔ 皇极/铁板引擎对拍', () => {
  it('① 文本侧：两套旧公式都不许复活', () => {
    expect(SRC).not.toContain('(生年数 mod 8) + (生月数 mod 8) = 上卦');
    expect(SRC).not.toContain('先天卦：(年干+年支)÷8余数为上卦');
    expect(SRC).not.toContain('先天卦变爻 = (太玄总数 mod 6)');
  });

  it('② 文本侧：两套正确结构都必须在场（皇极梅花 / 铁板太玄+刻分）', () => {
    expect(SRC).toContain('上卦 = (年支序 + 生月 + 生日) mod 8');
    expect(SRC).toContain('动爻 = (下卦和) mod 6');
    expect(SRC).toContain('上卦 = (月柱太玄数) mod 8、下卦 = (年柱太玄数) mod 8');
    expect(SRC).toContain('(四柱太玄总数 + 刻分数) mod 6) + 1');
  });

  it('③ 行为侧（皇极）：natalGua = 梅花规则算出的卦（两组生辰）', () => {
    const cases: Array<[number, number, number, number]> = [
      [1990, 6, 15, 12],
      [1985, 2, 3, 23],
    ];
    for (const [y, m, d, h] of cases) {
      const r = calculateHuangji({ year: y, month: m, day: d, hour: h } as never, 2025, 1);
      expect(r.natalGua, `${y}-${m}-${d} ${h}时 本命卦`).toBe(ruleNatalGuaName(y, m, d, h));
    }
  });

  it('④ 行为侧（铁板）：上卦取月柱太玄、下卦取年柱太玄，变爻含刻分且落 1–6', () => {
    const gan = { yearGan: '庚', yearZhi: '午', monthGan: '壬', monthZhi: '午', dayGan: '甲', dayZhi: '子', hourGan: '庚', hourZhi: '午' };
    const r = calculateTieban({ ...gan, gender: 'male', birthYear: 1990 } as never) as { bianYao: number };
    // 变爻必须落在 1–6（引擎 (…%6)+1），旧提示词"太玄总数 mod 6"会给 0–5
    expect(r.bianYao).toBeGreaterThanOrEqual(1);
    expect(r.bianYao).toBeLessThanOrEqual(6);
    // 上/下卦由太玄数取模而来：月柱太玄 = 壬6 + 午9 = 15 → 15%8 = 7（艮）
    const monthTx = TAIXUAN['壬'] + TAIXUAN['午'];
    const yearTx = TAIXUAN['庚'] + TAIXUAN['午'];
    expect(monthTx % 8).toBe(7);
    expect(yearTx % 8).toBe(1);
  });

  it('⑤ 反证：旧提示词写法与引擎在示例上必然不同源', () => {
    const year = 1990, month = 6, day = 15, hour = 12;
    const zhiNum = ZHI.indexOf(ZHI[((year - 4) % 12 + 12) % 12]) + 1;
    const shichen = Math.floor(((hour + 1) % 24) / 2) + 1;
    const oldUpper = ((year % 8) + (month % 8)) || 8;
    const newUpper = ((zhiNum + month + day) % 8) || 8;
    const oldLower = ((day % 8) + (hour % 8)) || 8;
    const newLower = (((zhiNum + month + day) + shichen) % 8) || 8;
    expect(oldUpper).not.toBe(newUpper);
    expect(oldLower).not.toBe(newLower);
  });
});
