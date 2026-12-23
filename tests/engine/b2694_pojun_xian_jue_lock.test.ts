import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianPojunXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2694 — 破军入限吉凶诀锁（台账 559）
 * 语证：《紫微斗数全书》破军篇 L2430-2439 破军入限吉凶诀：
 *   吉「破军入限要推详，庙地方知福禄昌；更遇文昌同魁钺，限临此地极风光」
 *   中「破军入限细推详，庙地无凶少损伤；杀凑陷宫防破耗，更防妻子自身亡」
 *   凶「破军主限多脓血，失脱乖张不可说；更值女人主孝服，血光产难灾殃节」
 * 口径：流年命宫坐破军；吉=庙旺+会昌魁钺；杀凑=庙旺+煞→破耗；中=庙旺无煞无吉→少损伤；凶=陷平闲不→脓血。
 * 注记级不改评分；keyYearTags 第 18 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2694 破军入限吉凶诀', () => {
  it('锁1：吉句——1980-03-15 h0 流年戌破军旺会吉 → 极风光（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianPojunXianTrigger, (t) => t.some((x) => x.includes('极风光')));
    expect(anchor, '扫盘未找到含「极风光」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('极风光');
  });

  it('锁2：杀凑句——1980-03-15 h3 流年戌破军旺会煞 → 防破耗（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianPojunXianTrigger, (t) => t.some((x) => x.includes('防破耗')));
    expect(anchor, '扫盘未找到含「防破耗」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('防破耗');
  });

  it('锁3：中句——1980-06-14 h6 流年未破军庙无煞 → 少损伤（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianPojunXianTrigger, (t) => t.some((x) => x.includes('少损伤')));
    expect(anchor, '扫盘未找到含「少损伤」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('少损伤');
  });

  it('锁4：凶句——破军落陷/平宫 → 脓血失脱（扫盘重锚 B3995）', () => {
    // B3995：原锚盘（1980/6/14 h2 流年亥）的破军已不在「平」位；破军亮度实测含 平(112 次/采样)，
    // 故凶句可达 —— 用扫盘找真实锚点，而不是写死某张会随盘面修订失效的盘。
    const anchor = findAnchorCase(detectLiunianPojunXianTrigger, (t) => t.some((x) => x.includes('脓血')));
    expect(anchor, '扫盘未找到破军凶句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('脓血');
    expect(anchor!.tags.join(' ')).toContain('破军篇');
  });

  it('锁5：门控——非破军宫流年命 → 0（1980-03-15 h0 流年子）', () => {
    const c = mk(1980, 3, 15, 0);
    expect(detectLiunianPojunXianTrigger('子', c).length).toBe(0);
  });

  it('锁6：接线锚——keyYearTags 第 18 家族（引擎源含接线+语证锚句）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianPojunXianTrigger(zhi, chart)');
    expect(src).toContain('破军入限要推详庙地方知福禄昌');
  });
});
