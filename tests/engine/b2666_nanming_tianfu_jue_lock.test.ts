import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { analyzeNanmingTianfu, nanmingJueSummary } from '../../src/engine/ziwei/ziwei_nanming_jue.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2666 — 男命天府吉凶诀注记锁（B2660-B2665 天府家族收官，台账 531）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L817-823）：
 *   「天府之星守命宫，加之权禄喜相逢，魁昌左右来相会，附凤扳龙上九重。
 *     火铃羊陀三方会，为人奸诈多劳碌，空劫同垣不为佳，只在空门享福人。」
 * 双锚：1984-11-10 卯时男盘（基础+权禄廉贞+空劫地空）；1972-04-08 巳时男盘（+权禄紫微+魁昌左辅附凤扳龙）。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number, gender: 'male' | 'female' = 'male'): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender,
  });
}

describe('B2666 男命天府吉凶诀', () => {
  it('锁1：天府守命+生年权禄+空劫同垣→吉凶并存（1984-11-10 卯时男盘 探针实测）', () => {
    const c = buildChart(1984, 11, 10, '甲', '子', 3);
    expect(c.palaces[c.mingGong].dizhi).toBe('申');
    expect(c.palaces[c.mingGong].mainStars).toContain('天府');
    const r = analyzeNanmingTianfu(c);
    const base = r.hits.find(h => h.quote === '天府之星守命宫');
    const quanLu = r.hits.find(h => h.quote === '加之权禄喜相逢');
    const kong = r.hits.find(h => h.quote.includes('空劫同垣'));
    expect(base).toBeDefined();
    expect(quanLu).toBeDefined();
    expect(quanLu!.stars).toContain('廉贞'); // 甲年廉贞化禄
    expect(kong).toBeDefined();
    expect(kong!.verdict).toBe('凶');
    expect(kong!.stars).toContain('地空');
  });

  it('锁2：天府守命+权禄紫微+魁昌左辅→附凤扳龙全吉锚（1972-04-08 巳时男盘 探针实测）', () => {
    const c = buildChart(1972, 4, 8, '壬', '子', 4);
    expect(c.palaces[c.mingGong].dizhi).toBe('亥');
    const r = analyzeNanmingTianfu(c);
    const gui = r.hits.find(h => h.quote.includes('附凤扳龙'));
    expect(gui).toBeDefined();
    expect(gui!.verdict).toBe('吉');
    expect(gui!.stars).toContain('天魁');
    expect(gui!.stars).toContain('左辅');
    const quanLu = r.hits.find(h => h.quote === '加之权禄喜相逢');
    expect(quanLu!.stars).toContain('紫微'); // 壬年紫微化权
  });

  it('锁3：命宫无天府→零命中+summary 兜底（诚实不触发）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 6); // 命宫@子巨门
    const r = analyzeNanmingTianfu(c);
    expect(r.hits).toHaveLength(0);
    expect(nanmingJueSummary(r)).toContain('本诀不触发');
  });

  it('锁4：源码锚——四句逐字+MODERN_NOTE+女盘不误触发', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_nanming_jue.ts'), 'utf-8');
    expect(src).toContain('天府之星守命宫，加之权禄喜相逢，魁昌左右来相会，附凤扳龙上九重');
    expect(src).toContain('火铃羊陀三方会，为人奸诈多劳碌');
    expect(src).toContain('空劫同垣不为佳，只在空门享福人');
    expect(src).toContain('B2666');
    // 女盘天府不在命宫时（1990 盘族）不触发——由「天府守命」门槛保证
    const c = buildChart(1990, 6, 14, '庚', '午', 1);
    expect(c.palaces[c.mingGong].mainStars).not.toContain('天府');
    expect(analyzeNanmingTianfu(c).hits).toHaveLength(0);
  });
});
