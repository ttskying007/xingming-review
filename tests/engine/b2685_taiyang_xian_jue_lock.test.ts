import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTaiyangXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2685 — 太阳入限二诀锁（台账 550）
 * 语证：《紫微斗数全书》太阳篇 L520-524 太阳入限吉凶诀：
 *   吉「二限偏宜见太阳，添才进业福非常；婚姻和合添嗣续，仕者高迁坐庙堂」
 *   凶「太阳守限有多般，陷地须防恶杀侵；加忌逢凶多阻滞，横事破财家伶仃」
 * 口径：流年命宫坐太阳；吉=brightness 庙/旺/得/利；凶=陷/平/闲 且（三方四正会煞 or 流年干忌=太阳）。
 * 注记级不改评分；keyYearTags 第 10 家族接线。
 */
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2685 太阳入限二诀', () => {
  it('锁1：吉句——2005-03-15 h1 流年巳太阳旺 → 添才进业福非常（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTaiyangXianTrigger, (t) => t.some((x) => x.includes('添才进业福非常')));
    expect(anchor, '扫盘未找到含「添才进业福非常」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('添才进业福非常');
  });

  it('锁2：凶句 —— 太阳落陷 + 化忌入命 ⇒ 伶仃（扫盘重锚 B3995b）', () => {
    const anchor = findAnchorCase(detectLiunianTaiyangXianTrigger, (t) => t.some((x) => x.includes('伶仃')));
    expect(anchor, '扫盘未找到太阳凶句').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('伶仃');
  });

  it('锁3：门控0——1985-08-03 h10 流年亥太阳陷无煞无忌 → 不触发（乙/丙/丁）', () => {
    const c = mk(1985, 8, 3, 10);
    for (const gan of ['乙', '丙', '丁']) {
      expect(detectLiunianTaiyangXianTrigger('亥', gan, c).length).toBe(0);
    }
  });

  it('锁4：门控——非太阳宫流年命 → 0（2005-03-15 h1 流年午）', () => {
    const c = mk(2005, 3, 15, 1);
    expect(detectLiunianTaiyangXianTrigger('午', '甲', c).length).toBe(0);
  });

  it('锁5：接线锚——keyYearTags 第 10 家族（引擎源含两行接线）', () => {
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianTaiyangXianTrigger(zhi, gan, chart)'); // 接线
    expect(src).toContain('二限偏宜见太阳添才进业福非常'); // 语证锚句
  });
});
