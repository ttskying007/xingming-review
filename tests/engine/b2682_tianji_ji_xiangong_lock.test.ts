import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianjiXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';

/**
 * B2682 — 天机化忌落闲宫/最凶注记锁（台账 547）
 * 语证：《全书》天机篇 L406-410：
 *   「天机化忌落闲宫，纵有财官亦不终，退尽家财兼寿夭，飘蓬僧道住山中」
 *   + 注解「以天机化忌为最凶，大小限流年需要注意」。
 * 口径：流年命宫坐天机 + 流年干丙/戊（sihua.ji==='天机'）；
 *   brightness 陷/闲/平 → 闲宫全句；庙/得/旺 → 仅最凶注记。纯注记不改评分。
 */

function chart(y: number, m: number, d: number, h: number) {
  return calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as any);
}

describe('B2682 天机化忌入流年命宫', () => {
  it('锁1：陷宫 —— 天机化忌落陷宫 ⇒ 落闲宫全句（扫盘重锚 B3995b）', () => {
    const anchor = findAnchorCase(detectLiunianTianjiXianTrigger, (t) => t.some((x) => x.includes('化忌落闲宫')));
    expect(anchor, '扫盘未找到天机化忌「落闲宫」句').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('化忌落闲宫');
  });

  it('锁2：旺宫 —— 天机化忌在庙旺宫 ⇒ 走「见忌星守限」句（扫盘重锚 B3995b）', () => {
    const anchor = findAnchorCase(detectLiunianTianjiXianTrigger, (t) => t.some((x) => x.includes('化忌入命') && x.includes('最凶')));
    expect(anchor, '扫盘未找到天机化忌「最凶注记」句').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('以化忌为最凶');
  });

  it('锁3：门控——乙/丁干（ji≠天机）不触发忌句；旺宫锚同盘乙干仅吉句', () => {
    const c = chart(2005, 3, 15, 1) as any;
    const tagsYi = detectLiunianTianjiXianTrigger('未', '乙', c);
    expect(tagsYi.some((t) => t.includes('化忌'))).toBe(false);
    const c0 = chart(2005, 3, 15, 0) as any;
    expect(detectLiunianTianjiXianTrigger('卯', '丁', c0).some((t) => t.includes('化忌'))).toBe(false);
  });

  it('锁4：接线锚——B2682 层在 B2681 函数内（keyYearTags 第 9 家族共用）', () => {
    const src = require('node:fs').readFileSync('src/engine/ziwei/ziwei_dayun_enhanced.ts', 'utf-8');
    expect(src).toContain('B2682：丙/戊干');
    expect(src).toContain('天机化忌落闲宫，纵有财官亦不终');
  });
});
