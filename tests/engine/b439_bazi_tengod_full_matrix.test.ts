/**
 * B439 十神全矩阵守门（getTenGod 10 干 × 10 干 = 100 组合）
 *
 * 标准定义（《子平真诠·论十神配合》通行口径）：
 *   同我=比肩(同极)/劫财(异极)；我生=食神(同极)/伤官(异极)；
 *   我克=偏财(同极)/正财(异极)；克我=七杀(同极)/正官(异极)；
 *   生我=偏印(同极)/正印(异极)。
 * 引擎：bazi_engine.ts getTenGod（五行序+极性规则式）。
 * 此前仅由命例测试隐式覆盖，无全量直测——十神错一项即全链路（六亲/格局/
 * 神煞/断语）系统性偏差，属地基级风险点。
 */
import { describe, it, expect } from 'vitest';
import { getTenGod } from '../../src/engine/bazi/bazi_engine';

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ELEM = (g: number) => Math.floor(g / 2); // 木火土金水
const SHENG: Record<number, number> = { 0: 1, 1: 2, 2: 3, 3: 4, 4: 0 }; // 木→火→土→金→水→木

function expectedTenGod(s: number, t: number): string {
  const es = ELEM(s), et = ELEM(t);
  const same = s % 2 === t % 2;
  if (et === es) return same ? '比肩' : '劫财';
  if (SHENG[es] === et) return same ? '食神' : '伤官';           // 我生
  if (SHENG[SHENG[es]] === et) return same ? '偏财' : '正财';    // 我克
  if (SHENG[SHENG[et]] === es) return same ? '七杀' : '正官';    // 克我
  return same ? '偏印' : '正印';                                 // 生我
}

describe('B439 十神全矩阵（标准定义式 vs 引擎）', () => {
  it('100 组合全量：引擎输出与标准定义逐项一致', () => {
    for (let s = 0; s < 10; s++) {
      for (let t = 0; t < 10; t++) {
        expect(getTenGod(GANS[s], GANS[t]), `${GANS[s]}→${GANS[t]}`)
          .toBe(expectedTenGod(s, t));
      }
    }
  });

  it('甲行硬锚：比劫食伤财官印十位（日主甲木标准矩阵行）', () => {
    expect(['比肩', '劫财', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印'])
      .toEqual(GANS.split('').map(g => getTenGod('甲', g)));
  });

  it('镜像不变量：比肩/劫财对称；食神↔偏印、伤官↔正印、偏财↔七杀、正财↔正官', () => {
    for (let s = 0; s < 10; s++) {
      for (let t = 0; t < 10; t++) {
        if (s === t) continue;
        const fwd = getTenGod(GANS[s], GANS[t]);
        const rev = getTenGod(GANS[t], GANS[s]);
        const mirror: Record<string, string> = {
          '比肩': '比肩', '劫财': '劫财',
          '食神': '偏印', '偏印': '食神',
          '伤官': '正印', '正印': '伤官',
          '偏财': '七杀', '七杀': '偏财',
          '正财': '正官', '正官': '正财',
        };
        expect(rev, `${GANS[s]}→${GANS[t]}=${fwd} 的镜像应为 ${mirror[fwd]}`).toBe(mirror[fwd]);
      }
    }
  });
});
