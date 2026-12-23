/**
 * B3156 — 七杀入限吉凶诀实装锁 + 丧门巨门句丁忧补
 *
 * 模块：src/engine/ziwei/ziwei_dayun_enhanced.ts（detectLiunianQishaXianTrigger 新函数
 *       + keyYearTags 接线 + B2655 丧门巨门升级句补「居官失职有丁忧」句尾）。
 * 语证：《紫微斗数全书》七杀篇七杀入限吉凶诀（wikisource 卷二）——
 *   吉：「二限虽然逢七杀，从容和缓家道发；对宫天府正来朝，仕宦逢之名显达」；
 *   凶：「七杀之星主啾唧，作事艰难俱有失；更加恶曜在限中，主有官灾多病疾」。
 * 勘察（B3156 滑窗清点）：卷二入限吉凶诀主星域 B2681-B2703 已大面积装机；
 *   七杀入限诀为唯一整段缺口（半句级滑窗比对 miss）；巨门第二诀前半 B2595/B2655 已装，
 *   「居官失职有丁忧」句尾本批补。
 */
import { describe, expect, it } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianQishaXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import { readFileSync } from 'fs';

const mk = (m: number, d: number, h: number, gender: 'male' | 'female' = 'male') =>
  calculateZiweiChart({ lunarYear: 1984, lunarMonth: m, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender });

describe('B3156 七杀入限吉凶诀', () => {
  it('锁1：源码结构锚（函数存在+接线+判据注释+丧门丁忧补）', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_dayun_enhanced.ts', 'utf-8');
    expect(src).toContain('export function detectLiunianQishaXianTrigger');
    expect(src).toContain('detectLiunianQishaXianTrigger(zhi, gan, chart)'); // 接线
    expect(src).toContain('七杀之星主啾唧作事艰难俱有失'); // 凶句语证锚
    expect(src).toContain('二限虽然逢七杀从容和缓家道发'); // 吉句语证锚
    expect(src).toContain('居官失职有丁忧'); // 丧门丁忧补句
  });

  it('锁2：真盘扫描——七杀守限凶面（三方会煞→主啾唧句）', () => {
    const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    let hit: string | null = null;
    for (const zhi of ZHI) {
      if (hit) break;
      for (let m = 1; m <= 12 && !hit; m++)
        for (let d = 1; d <= 15 && !hit; d++)
          for (let h = 0; h < 12; h++) {
            const c = mk(m, d, h);
            const idx = ZHI.indexOf(zhi);
            const pal = (c as any).palaces[idx];
            if (!pal || !pal.mainStars.includes('七杀')) continue;
            const tags = detectLiunianQishaXianTrigger(zhi, '甲', c);
            const t = tags.find((x) => x.includes('七杀之星主啾唧'));
            if (t) {
              expect(t).toContain('作事艰难俱有失');
              expect(t).toContain('主有官灾多病疾');
              hit = t;
              break;
            }
          }
    }
    expect(hit).not.toBeNull();
  });

  it('锁3：真盘扫描——七杀守限吉面（庙旺+吉曜≥2+天府对照→家道发句）', () => {
    const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    let hit: string | null = null;
    for (const zhi of ZHI) {
      if (hit) break;
      for (let m = 1; m <= 12 && !hit; m++)
        for (let d = 1; d <= 15 && !hit; d++)
          for (let h = 0; h < 12; h++) {
            const c = mk(m, d, h);
            const idx = ZHI.indexOf(zhi);
            const pal = (c as any).palaces[idx];
            if (!pal || !pal.mainStars.includes('七杀') || !['庙', '旺'].includes(pal.brightness ?? '')) continue;
            const tags = detectLiunianQishaXianTrigger(zhi, '甲', c);
            const t = tags.find((x) => x.includes('从容和缓家道发'));
            if (t) {
              expect(t).toContain('对宫天府正来朝');
              expect(t).toContain('仕宦逢之名显达');
              hit = t;
              break;
            }
          }
    }
    expect(hit).not.toBeNull();
  });

  it('锁4：族回归——巨门丧门句扩尾后 b2656 断言语义仍过', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_dayun_enhanced.ts', 'utf-8');
    expect(src).toContain('主惹讼是非、事不周，居官失职有丁忧');
    expect(src).toContain('若遇丧门事不周士庶逢之多惹讼居官失职有丁忧');
  });
});
