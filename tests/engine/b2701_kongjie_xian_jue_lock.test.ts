import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianKongjieXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2701 — 地劫天空（地空）入限吉凶诀锁（台账 566）
 * 语证：《紫微斗数全书》地劫篇 L3039-3043 / 天空篇 L3057-3068：
 *   地劫凶「劫星二限若相逢，未免当年无祸危；太岁杀临多疾厄，官符星遇有官符」
 *   天空凶「空亡入限破田庄，妻子须防有损伤；财帛不为多败失」
 *   劫空同限「劫空二限最乖张，夫子在陈也绝粮；项羽英雄曾丧国，绿珠逢此坠楼亡」
 *   特例「极居卯酉劫空临，为僧为道福兴隆；乐享山林有师号，福寿双全到古龄」
 * 口径：流年命宫坐地劫/地空；同宫→乖张句；会紫微→僧道特例（两面并陈）；单星→凶句+会吉曜缓冲注。
 * keyYearTags 第 25 家族。
 */
const GAN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: GAN[(y - 4) % 10], yearZhi: '', gender: 'male' } as any);

describe('B2701 地劫天空入限吉凶诀', () => {
  it('锁1：劫空同宫——1980庚-03-15 h0 流年亥 → 乖张绝粮', () => {
    const c = mk(1980, 3, 15, 0);
    const tags = detectLiunianKongjieXianTrigger('亥', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('乖张');
    expect(tags[0]).toContain('绝粮');
  });

  it('锁2：单地劫——1980庚-03-15 h2 流年丑 → 祸危', () => {
    const c = mk(1980, 3, 15, 2);
    const tags = detectLiunianKongjieXianTrigger('丑', c);
    expect(tags[0]).toContain('祸危');
  });

  it('锁3：单地空——1980庚-03-15 h2 流年酉 → 破田庄', () => {
    const c = mk(1980, 3, 15, 2);
    const tags = detectLiunianKongjieXianTrigger('酉', c);
    expect(tags[0]).toContain('破田庄');
  });

  it('锁4：紫微特例——1980庚-01-01 h2 流年丑（紫微@酉劫空在命）→ 僧道福隆', () => {
    const c = mk(1980, 1, 1, 2);
    const tags = detectLiunianKongjieXianTrigger('丑', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('为僧为道福兴隆');
  });

  it('锁5：门控+接线锚——非劫空宫→0；keyYearTags 第 25 家族', () => {
    const c = mk(1980, 3, 15, 0);
    expect(detectLiunianKongjieXianTrigger('子', c).length).toBe(0);
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianKongjieXianTrigger(zhi, chart)');
    expect(src).toContain('劫星二限若相逢未免当年无祸危');
  });
});
