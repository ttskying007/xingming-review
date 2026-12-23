import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { analyzeNvmingGusui } from '../../src/engine/ziwei/ziwei_nvming_gusui.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2660 — 紫微女命身宫专论锁（B2648 骨髓赋家族姊妹篇，台账 525）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt）：
 *   L318「紫微女命守身宫，天府尊星同到宫，更得吉星同主照，金冠封赠福滔滔」
 *   L824「女人天府命身宫，性格聪明花样容」
 * 三分支：紫微守身宫=紫府+吉星（金冠封赠）/紫府无吉（格成而力减）/仅紫微（仅记守身）。
 * 诚实化：注记级不改评分（B2626/B2643 同政策）。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'female',
  });
}

describe('B2660 紫微女命身宫专论', () => {
  it('锁1：紫微天府+吉星守身宫→金冠封赠满句（1991-04-18 巳时盘身宫@寅 探针实测）', () => {
    const c = buildChart(1991, 4, 18, '辛', '未', 10);
    const shen = c.palaces[c.shenGong];
    expect(shen.dizhi).toBe('寅');
    expect(shen.mainStars).toContain('紫微');
    expect(shen.mainStars).toContain('天府');
    expect(shen.auxStars).toContain('文曲'); // 吉星同主照
    const hit = analyzeNvmingGusui(c).hits.find(h => h.quote.includes('守身宫'));
    expect(hit).toBeDefined();
    expect(hit!.quote).toContain('金冠封赠福滔滔');
    expect(hit!.verdict).toBe('吉');
    expect(hit!.note).toContain('天魁'); // 吉星列举
  });

  it('锁2：紫微守身宫未会天府→「仅记守身」诚实分支（1984-12-10 亥时盘身宫@戌）', () => {
    const c = buildChart(1984, 12, 10, '甲', '子', 11);
    const shen = c.palaces[c.shenGong];
    expect(shen.dizhi).toBe('戌');
    expect(shen.mainStars).toContain('紫微');
    expect(shen.mainStars).not.toContain('天府');
    const hit = analyzeNvmingGusui(c).hits.find(h => h.quote.includes('守身宫'));
    expect(hit).toBeDefined();
    expect(hit!.quote).toBe('紫微女命守身宫');
    expect(hit!.note).toContain('仅记守身');
  });

  it('锁3：女人天府命身宫——未时盘身宫@未天府触发（1990 探针实测）', () => {
    const ld = solarToLunarAccurate(new Date(1990, 6, 14));
    const c = calculateZiweiChart({ lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day, hour: 1, yearGan: '庚', yearZhi: '午', gender: 'female' });
    expect(c.palaces[c.shenGong].mainStars).toContain('天府');
    const hit = analyzeNvmingGusui(c).hits.find(h => h.quote.includes('命身宫'));
    expect(hit).toBeDefined();
    expect(hit!.quote).toContain('性格聪明花样容');
    expect(hit!.where).toBe('身宫本宫');
  });

  it('锁4：源码锚——两条语证逐字+三分支+MODERN_NOTE', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_nvming_gusui.ts'), 'utf-8');
    expect(src).toContain('紫微女命守身宫，天府尊星同到宫，更得吉星同主照，金冠封赠福滔滔');
    expect(src).toContain('女人天府命身宫，性格聪明花样容');
    expect(src).toContain('格成而力减'); // 紫府无吉分支
    expect(src).toContain('仅记守身'); // 仅紫微分支
    expect(src).toContain('B2660：语证 ziwei_doushu_quanshu.txt L318/L824');
  });
});
