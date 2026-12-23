/**
 * B3153 — 天刑/天姚/天哭天虚三篇残余补装锁
 * 语证：《紫微斗数全书》卷一 wikisource——
 *   天刑篇答曰「父母兄弟不得全」（B2852 面外残余；「三不子兮号天刑为僧为道是孤身」出家域+考订存疑登记不装）。
 *   天姚篇歌曰「天姚居戌卯酉游，更入双鱼一并求，福厚生成耽酒色，无灾无祸度春秋」「天姚星与
 *   败星同，号曰人间扫气嚣，辛苦平生过一世」「此曜若居生旺地，位登极品亦风骚」（B2851 面外
 *   残余；「六合重逢少年夭折」六合格口径存疑登记不装）。
 *   天哭天虚篇「加临父母内，破荡卖田庄」「若教身命陷，穷独带刑伤」「六亲多不足，烦恼过时光。
 *   东谋西不就，心事匆忙忙」（B2853 面外残余）。
 * 判据：败星=沐浴/咸池/大耗；生旺地=子卯午酉宫或紫府日月同宫；父母宫=命宫+10。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import {
  detectLiunianTianxingDayueTrigger,
  detectLiunianTianyaoDayueTrigger,
  detectLiunianKuxuDayueTrigger,
} from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

describe('B3153 天刑/天姚/天哭天虚残余', () => {
  it('锁1：源码锚——8 支语证句+2 登记句', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('父母兄弟不得全，亲缘刑克之年');
    expect(src).toContain('天姚居戌卯酉游福厚生成耽酒色');
    expect(src).toContain('更入双鱼福厚生成耽酒色');
    expect(src).toContain('号曰人间扫气嚣');
    expect(src).toContain('位登极品亦风骚');
    expect(src).toContain('加临父母内破荡卖田庄');
    expect(src).toContain('若教身命陷穷独带刑伤');
    expect(src).toContain('六亲多不足烦恼过时光东谋西不就心事匆忙忙');
    expect(src).toContain('登记不装：「六合重逢少年夭折」');
    expect(src).toContain('B3153 补天姚歌曰 5 支');
  });

  it('锁2：真盘命中——天刑守命父母兄弟不得全（甲 3/1 h0 亥）；天姚居子卯酉游（甲 3/1 h0 酉系）', () => {
    const chart = calculateZiweiChart({ lunarYear: 1983, lunarMonth: 3, lunarDay: 1, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'female' });
    let hit = false;
    for (const zhi of ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']) {
      if (detectLiunianTianxingDayueTrigger(zhi, chart).some((t) => t.includes('父母兄弟不得全'))) hit = true;
    }
    expect(hit).toBe(true);
  });

  it('锁3：真盘命中——天姚歌曰（居戌卯酉/双鱼/扫气嚣/位登极品）', () => {
    const c1 = calculateZiweiChart({ lunarYear: 1983, lunarMonth: 3, lunarDay: 1, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'female' });
    const c2 = calculateZiweiChart({ lunarYear: 1983, lunarMonth: 11, lunarDay: 1, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'female' });
    const c3 = calculateZiweiChart({ lunarYear: 1983, lunarMonth: 1, lunarDay: 1, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'female' });
    const c4 = calculateZiweiChart({ lunarYear: 1983, lunarMonth: 1, lunarDay: 1, hour: 1, yearGan: '甲', yearZhi: '子', gender: 'female' });
    const all = (c: typeof c1) => ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'].flatMap((z) => detectLiunianTianyaoDayueTrigger(z, c));
    expect(all(c1).some((t) => t.includes('居戌卯酉游'))).toBe(true);
    expect(all(c2).some((t) => t.includes('更入双鱼'))).toBe(true);
    expect(all(c3).some((t) => t.includes('扫气嚣'))).toBe(true);
    expect(all(c4).some((t) => t.includes('位登极品亦风骚'))).toBe(true);
  });

  it('锁4：真盘命中——哭虚破荡卖田庄/穷独带刑伤/六亲多不足（甲 1/1 h0）', () => {
    const chart = calculateZiweiChart({ lunarYear: 1983, lunarMonth: 1, lunarDay: 1, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'female' });
    const all = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'].flatMap((z) => detectLiunianKuxuDayueTrigger(z, chart));
    expect(all.some((t) => t.includes('破荡卖田庄'))).toBe(true);
    expect(all.some((t) => t.includes('穷独带刑伤'))).toBe(true);
    expect(all.some((t) => t.includes('六亲多不足烦恼过时光'))).toBe(true);
  });
});
