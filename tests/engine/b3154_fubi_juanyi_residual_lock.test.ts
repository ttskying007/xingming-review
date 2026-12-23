/**
 * B3154 — 左辅右弼卷一答曰首段残余补装锁
 * 语证：《紫微斗数全书》卷一 wikisource——
 *   【问左辅所主若何】希夷曰「左辅帝极主宰之星，守身命诸宫降福。主人形貌敦厚慷慨风流」
 *   （「僧道清闲温重贤晓旺地封赠」出家域登记不装）。
 *   【问右弼所主若何】希夷曰「右弼帝极主宰之星，守身命文墨精通」「女人贤良有志，
 *   纵四杀冲破，不为下贱」。
 *   歌曰「喜居日月侧，文人遇禹门」（B2840 已装夫妻位/廉贞并/失君三支，本批补禹门句守命版）。
 * B2806 已装：紫府三合冲照/火忌冲破；B2840 已装：失君/二婚/钳髡。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianFubiTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

const allPalaces = (c: ReturnType<typeof calculateZiweiChart>) =>
  ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'].flatMap((z) => detectLiunianFubiTrigger(z, c));

describe('B3154 左辅右弼卷一答曰残余', () => {
  it('锁1：源码锚——3 支语证句+登记句+B3154 注释', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('帝极主宰之星守身命诸宫降福主人形貌敦厚慷慨风流');
    expect(src).toContain('帝极主宰之星守身命文墨精通');
    expect(src).toContain('女人贤良有志不为下贱，助力受损而品格不失之年守正待时');
    expect(src).toContain('文人遇禹门喜居日月侧，科名得助之年利考试扬名');
    expect(src).toContain('「僧道清闲温重贤晓旺地封赠」出家域登记不装');
    expect(src).toContain('③b B3154 补卷一答曰首段 3 支');
  });

  it('锁2：真盘命中——帝极主宰之星守命（甲 1/1 h4 戌）', () => {
    const c = calculateZiweiChart({ lunarYear: 1983, lunarMonth: 1, lunarDay: 1, hour: 4, yearGan: '甲', yearZhi: '子', gender: 'female' });
    expect(allPalaces(c).some((t) => t.includes('帝极主宰之星'))).toBe(true);
  });

  it('锁3：真盘命中——贤良有志不为下贱（甲 5/1 h10 申）', () => {
    const c = calculateZiweiChart({ lunarYear: 1983, lunarMonth: 5, lunarDay: 1, hour: 10, yearGan: '甲', yearZhi: '子', gender: 'female' });
    expect(allPalaces(c).some((t) => t.includes('贤良有志不为下贱'))).toBe(true);
  });

  it('锁4：真盘命中——文人遇禹门（甲 9/1 h8 寅）', () => {
    const c = calculateZiweiChart({ lunarYear: 1983, lunarMonth: 9, lunarDay: 1, hour: 8, yearGan: '甲', yearZhi: '子', gender: 'female' });
    expect(allPalaces(c).some((t) => t.includes('文人遇禹门'))).toBe(true);
  });
});
