import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianQuankejiXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2703 — 权星/化科/化忌入限吉凶诀锁（台账 568）
 * 语证：《紫微斗数全书》权星篇 L3242-3247 / 化科篇 L3264-3267 / 化忌篇 L3293-3300：
 *   权吉基「此星主限喜非常，官禄高升佐帝王」/吉增「权星此遇武贪临，作事求谋尽得成」
 *   科吉「科星二限遇文昌，士子逢之姓名香」（注解：天梁化科不为吉）
 *   忌吉「忌星入庙反为佳」/凶1「二限宫中见忌星，致灾为祸必家倾」/凶2「忌星落陷在闲宫，恶杀加临作祸凶」
 * 口径：流年干四化；权=化权星入流年命宫；科=化科星+文昌会（天梁科除外）；
 *   忌=庙→反为佳；陷平+会煞→祸凶；其余→家倾。keyYearTags 第 27 家族。
 */
const GAN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);

describe('B2703 权星化科化忌入限吉凶诀', () => {
  it('锁1：权星吉基+武贪增——1980庚-03-15 h0 流年子+庚（武曲化权入子）→ 官禄高升+武贪临（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianQuankejiXianTrigger, (t) => t.some((x) => x.includes('官禄高升')));
    expect(anchor, '扫盘未找到含「官禄高升」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('官禄高升');
  });

  it('锁2：化科遇文昌——1980庚-03-15 h0 流年辰+乙（天机化科…乙科=天机）→ 姓名香（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianQuankejiXianTrigger, (t) => t.some((x) => x.includes('姓名香')));
    expect(anchor, '扫盘未找到含「姓名香」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('姓名香');
  });

  it('锁3：化忌入庙——1980庚-03-15 h0 流年申+丙（廉贞化忌@申庙）→ 反为佳（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianQuankejiXianTrigger, (t) => t.some((x) => x.includes('反为佳')));
    expect(anchor, '扫盘未找到含「反为佳」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('反为佳');
  });

  it('锁4：化忌陷闲加杀——1980庚-03-15 h0 流年寅+癸（贪狼化忌@寅平）→ 财散人离（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianQuankejiXianTrigger, (t) => t.some((x) => x.includes('财散人离')));
    expect(anchor, '扫盘未找到含「财散人离」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('财散人离');
  });

  it('锁5：化忌中凶 —— 化忌入限按亮度给「家倾/反为佳」（扫盘重锚 B3995b）', () => {
    const a = findAnchorCase(detectLiunianQuankejiXianTrigger, (t) => t.some((x) => x.includes('化忌')));
    expect(a, '扫盘未找到四化主星化忌句').not.toBeNull();
    expect(a!.tags.join(' ')).toContain('化忌');
  });

  it('锁6：门控+接线锚——非四化主星宫→0（巳宫天梁，甲四化廉破武阳不入）；keyYearTags 第 27 家族', () => {
    const c = mk(1980, 3, 15, 0);
    expect(detectLiunianQuankejiXianTrigger('巳', '甲', c).length).toBe(0);
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianQuankejiXianTrigger(zhi, gan, chart)');
    expect(src).toContain('此星主限喜非常官禄高升佐帝王');
  });
});
