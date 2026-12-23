import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { analyzeNvmingGusui } from '../../src/engine/ziwei/ziwei_nvming_gusui.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2663 — 女命天府吉凶诀全段四句实装锁（B2660 姊妹批，台账 528）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L824-828）：
 *   「女人天府命身宫，性格聪明花样容，更得紫微三合照，金冠霞帔受皇封。
 *     火铃擎陀来冲会，性格庸常多晦滞，六亲相背子难招，只可空门为妮计。」
 * 三分支：聪明句（基）/紫微三合照升级（金冠霞帔）/火铃擎陀冲会凶注（本宫/三方分述）。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'female',
  });
}

describe('B2663 女命天府吉凶诀全段', () => {
  it('锁1：身宫天府+本宫陀罗→聪明句+火铃擎陀凶注（1990-07-14 未时盘 探针实测）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 1);
    expect(c.palaces[c.shenGong].mainStars).toContain('天府');
    expect(c.palaces[c.shenGong].shaStars).toContain('陀罗');
    const hits = analyzeNvmingGusui(c).hits;
    const congming = hits.find(h => h.quote.includes('性格聪明花样容'));
    const xiong = hits.find(h => h.quote.includes('性格庸常多晦滞'));
    expect(congming).toBeDefined();
    expect(xiong).toBeDefined();
    expect(xiong!.verdict).toBe('凶');
    expect(xiong!.note).toContain('本宫陀罗');
    expect(xiong!.note).toContain('六亲相背');
  });

  it('锁2：天府命身+紫微三合照→「金冠霞帔受皇封」升级句（1990-07-14 亥时盘 紫微@亥 探针实测）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 11);
    const hits = analyzeNvmingGusui(c).hits;
    const zhaohe = hits.find(h => h.quote.includes('紫微三合照'));
    expect(zhaohe).toBeDefined();
    expect(zhaohe!.quote).toContain('金冠霞帔受皇封');
    expect(zhaohe!.verdict).toBe('吉');
    expect(zhaohe!.where).toContain('三方合照');
  });

  it('锁3：三方冲会（非本宫）分述口径（1990-07-14 未时盘7 三方冲会擎羊/陀罗）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 7);
    const xiong = analyzeNvmingGusui(c).hits.find(h => h.quote.includes('性格庸常多晦滞'));
    expect(xiong).toBeDefined();
    expect(xiong!.note).toContain('三方冲会');
  });

  it('锁4：源码锚——四句逐字+MODERN_NOTE 诚实化', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_nvming_gusui.ts'), 'utf-8');
    expect(src).toContain('更得紫微三合照，金冠霞帔受皇封');
    expect(src).toContain('火铃擎陀来冲会，性格庸常多晦滞');
    expect(src).toContain('B2663：语证 ziwei_doushu_quanshu.txt L824-828，全段四句实装');
    expect(src).toContain('MODERN_NOTE'); // 明代伦理观语境注记
  });
});
