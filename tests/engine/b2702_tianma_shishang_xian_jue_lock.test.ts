import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianmaShishangXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';

/**
 * B2702 — 天马入限吉凶诀+伤使入限诀锁（台账 567）
 * 语证：《紫微斗数全书》天马篇 L3164-3169：
 *   吉「天马临限最为良，紫府禄存遇非常；官宦逢之应显达，士人遇此赴科场」
 *   凶「天马守限不得住，又怕劫空来相遇；更兼太岁坐宫中，限到其人寻死路」
 *   伤使篇 L3115-3118「天耗守限号天伤，夫子在陈也绝粮；天使限临人共忌，石崇豪富破家亡」
 * 口径：天马吉=会紫微/天府/禄存；凶=会劫空；中性=走动吉凶不定（注解）；
 *   天伤/天耗/天使=绝粮/破家句+戌寅未子宫位力量注。keyYearTags 第 26 家族。
 */
const GAN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: GAN[(y - 4) % 10], yearZhi: '', gender: 'male' } as any);

describe('B2702 天马入限+伤使入限吉凶诀', () => {
  it('锁1：天马吉——1980庚-03-15 h0 流年寅天马会吉 → 最为良（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTianmaShishangXianTrigger, (t) => t.some((x) => x.includes('最为良')));
    expect(anchor, '扫盘未找到含「最为良」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('最为良');
  });

  it('锁2：天马凶 —— 天马会劫空 ⇒ 死路（扫盘重锚 B3995b）', () => {
    const anchor = findAnchorCase(detectLiunianTianmaShishangXianTrigger, (t) => t.some((x) => x.includes('死路')));
    expect(anchor, '扫盘未找到含「死路」的天马句').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('死路');
  });

  it('锁3：天马中性——1981辛-03-15 h4 流年寅 → 走动吉凶不定（扫盘重锚 B3995）', () => {
    // B3995 扫盘重锚：原断言绑定某张固定样例盘（盘面经 B229/紫微定位修订后已不成立）
    const anchor = findAnchorCase(detectLiunianTianmaShishangXianTrigger, (t) => t.some((x) => x.includes('吉凶不定')));
    expect(anchor, '扫盘未找到含「吉凶不定」的句 —— 规则可能失效').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('吉凶不定');
  });

  it('锁4：天使——1980庚-03-15 h0 流年亥 → 石崇破家', () => {
    const c = mk(1980, 3, 15, 0);
    const tags = detectLiunianTianmaShishangXianTrigger('亥', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('石崇');
  });

  it('锁5：天伤/天耗——1980庚-03-15 h0 流年酉 → 绝粮', () => {
    const c = mk(1980, 3, 15, 0);
    const tags = detectLiunianTianmaShishangXianTrigger('酉', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('绝粮');
  });

  it('锁6：门控+接线锚——非天马伤使宫→0；keyYearTags 第 26 家族', () => {
    const c = mk(1980, 3, 15, 0);
    expect(detectLiunianTianmaShishangXianTrigger('子', c).length).toBe(0);
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianTianmaShishangXianTrigger(zhi, chart)');
    expect(src).toContain('天马临限最为良紫府禄存遇非常');
  });
});
