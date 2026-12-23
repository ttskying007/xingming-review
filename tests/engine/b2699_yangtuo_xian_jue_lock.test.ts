import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianYangtuoXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2699 — 擎羊陀罗入限吉凶诀锁（台账 564）
 * 语证：《紫微斗数全书》擎羊篇 L2811-2819 / 陀罗篇 L2885-2890：
 *   擎羊吉「若遇紫微昌府会，财官显达福悠长」/缓冲「四墓生人免祸殃」
 *   擎羊凶「擎羊加杀最为凶，二限休教落陷逢；克子刑妻卖田庄，徙流贬配去从戎」
 *   陀罗中「限遇陀罗事亦多，必然忍耐要谦和」/凶「若无吉曜同相会，须教一梦入南柯」
 * 口径：流年命宫坐擎羊/陀罗（shaStars）；羊吉=会紫微文昌天府；羊凶=陷平+会火铃空劫；
 *   四墓生人（本命命宫辰戌丑未）缓冲注记；陀吉=会吉曜；陀凶=无吉曜。
 * 盘须传真实 yearGan（擎羊陀罗按年干安星）。keyYearTags 第 23 家族。
 */
const GAN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: GAN[(y - 4) % 10], yearZhi: '', gender: 'male' } as any);

describe('B2699 擎羊陀罗入限吉凶诀', () => {
  it('锁1：羊吉——1980庚-03-15 h1 流年酉擎羊会吉 → 财官显达', () => {
    const c = mk(1980, 3, 15, 1);
    const tags = detectLiunianYangtuoXianTrigger('酉', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('财官显达福悠长');
    expect(tags[0]).toContain('擎羊篇');
  });

  it('锁2：羊凶——1980庚-01-25 h8 流年酉擎羊平会煞 → 克子刑妻', () => {
    const c = mk(1980, 1, 25, 8);
    const tags = detectLiunianYangtuoXianTrigger('酉', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('克子刑妻');
  });

  it('锁3：羊缓冲——1980庚-03-15 h0 流年酉擎羊四墓生人 → 免祸殃', () => {
    const c = mk(1980, 3, 15, 0);
    const tags = detectLiunianYangtuoXianTrigger('酉', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('免祸殃');
  });

  it('锁4：陀吉——1980庚-03-15 h0 流年未陀罗会吉 → 忍耐谦和', () => {
    const c = mk(1980, 3, 15, 0);
    const tags = detectLiunianYangtuoXianTrigger('未', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('忍耐谦和');
  });

  it('锁5：陀凶——1982壬-06-14 h1 流年戌陀罗无吉 → 南柯', () => {
    const c = mk(1982, 6, 14, 1);
    const tags = detectLiunianYangtuoXianTrigger('戌', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('入南柯');
  });

  it('锁6：门控+接线锚——非羊陀宫→0；keyYearTags 第 23 家族', () => {
    const c = mk(1980, 3, 15, 0);
    expect(detectLiunianYangtuoXianTrigger('子', c).length).toBe(0);
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianYangtuoXianTrigger(zhi, chart)');
    expect(src).toContain('若遇紫微昌府会财官显达福悠长');
  });
});
