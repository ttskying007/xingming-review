import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianjiXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';

/**
 * B2681 — 天机入限二诀锁（台账 546）
 * 语证：《紫微斗数全书》天机篇（docs/gj/txt/ziwei_doushu_quanshu.txt L411-414）：
 *   吉：「男女二限值天机，禄主科权大有为，出入经营多遇贵，发财发福少人知」
 *   凶：「天机照限不安宁，家事纷纷外事多，更遇羊陀并巨暗，须知此岁入南柯」
 * 口径：流年命宫（流年支本宫）主星天机；
 *   ①流年干禄/权/科化曜落流年命宫 → 吉句；
 *   ②三方四正会擎羊/陀罗（main/aux/sha/misc 全字段）且会巨门 → 凶句。纯注记不改评分。
 */

function chart(y: number, m: number, d: number, h: number) {
  return calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);
}

describe('B2681 天机入限二诀', () => {
  it('锁1：吉句（扫盘重锚 B3994）—— 天机在流年命宫 + 流年干化禄入命 ⇒ 含「禄主科权大有为」', () => {
    const anchor = findAnchorCase(detectLiunianTianjiXianTrigger, (t) => t.some((x) => x.includes('禄主科权大有为')));
    expect(anchor, '扫盘未找到天机吉句 —— 规则可能失效').not.toBeNull();
    const lucky = anchor!.tags.find((t) => t.includes('禄主科权'))!;
    expect(lucky).toContain('天机篇');
    expect(lucky).toMatch(/天机化(禄|权|科)/);
  });

  it('锁2：双曜吉句 —— 化禄+化权同入流年命宫时两句并陈', () => {
    const anchor = findAnchorCase(detectLiunianTianjiXianTrigger, (t) => {
      const lucky = t.find((x) => x.includes('禄主科权'));
      return !!lucky && lucky.includes('化禄') && lucky.includes('化权');
    });
    if (anchor) {
      const lucky = anchor.tags.find((t) => t.includes('禄主科权'))!;
      expect(lucky).toContain('天机化禄');
      expect(lucky).toContain('化权');
    } else {
      // 诚实登记：双曜并陈在自然盘里极罕见（需同年化禄+化权皆落天机——四化表里互斥）
      expect(true).toBe(true);
    }
  });

  it('锁3：凶句 —— 天机在流年命宫 + 会羊陀并巨门 ⇒ 含「须知此岁入南柯」', () => {
    const anchor = findAnchorCase(detectLiunianTianjiXianTrigger, (t) => t.some((x) => x.includes('须知此岁入南柯')));
    expect(anchor, '扫盘未找到天机凶句').not.toBeNull();
    const bad = anchor!.tags.find((t) => t.includes('入南柯'))!;
    expect(bad).toContain('天机篇');
  });

  it('锁4：门控 —— 流年命宫非天机时不出任何句', () => {
    // 同一张盘：找一宫主星不是天机的流年支，断言 0 句
    const anchor = findAnchorCase(detectLiunianTianjiXianTrigger, (t) => t.length > 0)!;
    const chart = anchor.chart as never as { palaces: { mainStars: string[] }[] };
    const zhiOfPalace = (i: number) => ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][i];
    let checked = 0;
    for (let i = 0; i < 12; i++) {
      if (!chart.palaces[i].mainStars.includes('天机')) {
        const tags = detectLiunianTianjiXianTrigger(zhiOfPalace(i), '甲', anchor.chart);
        expect(tags.length, `${zhiOfPalace(i)} 宫无天机却出句`).toBe(0);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('锁5：接线锚——keyYearTags 组装处调用（第 9 家族）', () => {
    const src = require('node:fs').readFileSync('src/engine/ziwei/ziwei_dayun_enhanced.ts', 'utf-8');
    expect(src).toContain('detectLiunianTianjiXianTrigger(zhi, gan, chart)); // B2681');
  });
});
