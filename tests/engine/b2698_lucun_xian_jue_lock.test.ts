import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianLucunXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2698 — 禄存入限吉凶诀锁（台账 563）
 * 语证：《紫微斗数全书》禄存篇 L2678-2686 禄存入限吉凶诀：
 *   吉基「禄存主限最为良，作事求谋尽吉祥；仕禄逢之多转职，庶人遇此足钱粮」
 *   吉增「更有科权兼左右，定知此限富仓厢」
 *   凶「禄马交驰限步逢，最怕劫空相遇同；更兼太岁恶星冲，限倒其年入墓中」
 * 口径：流年命宫坐禄存（auxStars/miscStars 双字段）；凶=禄存+天马（禄马交驰）+会空劫；
 *   吉=最良基句；会科权/左右→富仓厢增强。**盘须传真实 yearGan（禄存按年干安星，yearGan='' 回退子宫）**。
 * 注记级不改评分；keyYearTags 第 22 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number, yg: string) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: yg, yearZhi: '', gender: 'male' } as any);

describe('B2698 禄存入限吉凶诀', () => {
  it('锁1：凶句——1980庚申-03-15 h1 流年申禄存天马会空劫 → 限倒入墓中', () => {
    const c = mk(1980, 3, 15, 1, '庚');
    const tags = detectLiunianLucunXianTrigger('申', '甲', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('入墓中');
    expect(tags[0]).toContain('禄存篇');
  });

  it('锁2：吉基句——1980庚申-03-15 h0 流年申禄存 → 最为良', () => {
    const c = mk(1980, 3, 15, 0, '庚');
    const tags = detectLiunianLucunXianTrigger('申', '甲', c);
    expect(tags[0]).toContain('最为良');
  });

  it('锁3：富仓厢增强——同盘流年申+甲（科=武曲会）→ 富仓厢追加句', () => {
    const c = mk(1980, 3, 15, 0, '庚');
    const tags = detectLiunianLucunXianTrigger('申', '甲', c);
    expect(tags.length).toBe(2);
    expect(tags[1]).toContain('富仓厢');
  });

  it('锁4：门控——非禄存宫流年命 → 0（1980庚申-03-15 h0 流年丑）', () => {
    const c = mk(1980, 3, 15, 0, '庚');
    expect(detectLiunianLucunXianTrigger('丑', '甲', c).length).toBe(0);
  });

  it('锁5：接线锚——keyYearTags 第 22 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianLucunXianTrigger(zhi, gan, chart)');
    expect(src).toContain('禄存主限最为良作事求谋尽吉祥');
  });
});
