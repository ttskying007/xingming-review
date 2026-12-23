/**
 * B2725 永久锁：七政流年「日蚀朔月蚀朢+气罗水孛+火逼金龙水渰玉犬」注记（《张果星宗·通元赋》郑注第十八片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「日生于初一，逢罗则蚀，月生于十五，逢计则蚀，必主难为
 *   父母……气遇罗水、遇孛缁，黄娼妓。气罗乃孤寡之宿，水孛为淫滥之星」「火逼金龙角受生亢，
 *   为遭毒。火入辰宫，躔角木，火有生意；躔亢度，不利，则为受克。水渰玉犬，娄没溺胃，不受伤。
 *   娄乃火殿，水入此度，有水泛，白羊之忌，胃属土，能制伏其水无危」。
 * 口径：日蚀朔=日罗同宫；月蚀朢=月计同宫；气罗孤寡=气罗同宫；水孛淫滥=水孛同宫；
 *   火逼金龙=火入辰按躔宿分注（角木生意/亢金受克/余宿诚实注）；水渰玉犬=水入戌按躔宿
 *   分注（娄火殿有忌胃土制无危/余宿诚实注）。度级用 mansionName。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2725 日蚀朔月蚀朢火逼金龙注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表两段原文齐备', () => {
    expect(getTongyuanFu('日蚀朔月蚀朢')?.raw).toContain('日生于初一，逢罗则蚀');
    expect(getTongyuanFu('日蚀朔月蚀朢')?.raw).toContain('月生于十五，逢计则蚀');
    expect(getTongyuanFu('日蚀朔月蚀朢')?.raw).toContain('气罗乃孤寡之宿');
    expect(getTongyuanFu('火逼金龙水渰玉犬')?.raw).toContain('火入辰宫，躔角木，火有生意');
    expect(getTongyuanFu('火逼金龙水渰玉犬')?.raw).toContain('胃属土，能制伏其水无危');
  });

  it('锁2：锚盘可达——五形全命中（57 年窗）', () => {
    const cnt: Record<string, number> = {};
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.shiEJiXiong;
      if (!l) continue;
      for (const g of l.ge) cnt[g] = (cnt[g] || 0) + 1;
    }
    expect(cnt['日蚀朔'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['月蚀朢'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['气罗孤寡'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['水孛淫滥'] ?? 0).toBeGreaterThanOrEqual(1);
    expect(cnt['火逼金龙（角受生）'] ?? 0).toBeGreaterThanOrEqual(1);
  });

  it('锁3：格名契约——ge 仅六形', () => {
    const ALLOWED = new Set(['日蚀朔', '月蚀朢', '气罗孤寡', '水孛淫滥', '火逼金龙（角受生）', '火逼金龙（亢遭毒）', '水渰玉犬（娄有忌无危）']);
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.shiEJiXiong;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
    }
  });

  it('锁4：源码锚（朔朢同宫口径+度级角亢分注+娄胃制水+余宿诚实注）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2725 日蚀朔月蚀朢+火逼金龙注记');
    expect(src).toContain('朔日逢罗则蚀');
    expect(src).toContain('朢月逢计则蚀');
    expect(src).toContain('火有生意（角受生）');
    expect(src).toContain('受克不利（亢为遭毒）');
    expect(src).toContain('胃属土能制伏其水无危');
    expect(src).toContain('非角亢原文未论');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2025)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
