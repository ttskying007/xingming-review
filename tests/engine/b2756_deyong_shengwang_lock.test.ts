/**
 * B2756 永久锁：衰旺注记「得用之星」纳入（B2707 差距①闭环）
 *
 * 语证（zhangguo_xingzong.txt L1038 衰旺段）：「如身命主及得用之星，宜旺不宜衰，
 * 须是升殿居垣方不以衰论也。」——B2707 实装时对象仅身命主二星，「得用之星」
 * 诚实登记未做；本轮纳入：得用=恩用仇难体系用星（getEycnRole role==='用'），
 * 与身命主同法判衰旺/垣殿免衰；身命主兼得用星去重。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2756 得用之星衰旺', () => {
  it('锁1：语证锚——「身命主及得用之星」原文在场', () => {
    const seg = getTongyuanFu('衰旺');
    expect(seg?.raw).toContain('如身命主及得用之星，宜旺不宜衰');
    expect(seg?.raw).toContain('升殿居垣方不以衰论');
  });

  it('锁2：锚盘得用之星入注——1980 盘 2026 得用条目在场且 verdict 判定', () => {
    const c = generateAstroChart('1980-03-15 00:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男', '未婚');
    const sw = analyzeQizhengLiunianYear(c, 2026)?.shengwang;
    expect(sw).toBeDefined();
    const dy = sw!.stars.filter((s) => s.star.startsWith('得用之星'));
    expect(dy.length).toBeGreaterThanOrEqual(1);
    for (const s of dy) {
      expect(['旺', '衰', '免衰（升殿居垣）', '不记（沐浴）']).toContain(s.verdict);
    }
  });

  it('锁3：去重——身命主兼得用星不重复记（1990 盘）', () => {
    const c = generateAstroChart('1990-07-14 08:30:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男', '未婚');
    const sw = analyzeQizhengLiunianYear(c, 2026)?.shengwang;
    expect(sw).toBeDefined();
    const names = sw!.stars.map((s) => s.star.replace(/^(命度主|身度主|得用之星)/, ''));
    expect(new Set(names).size).toBe(names.length);
  });

  it('锁4：源码锚——B2756 标记+去重表在场', () => {
    const s = readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8');
    expect(s).toContain('B2756：「得用之星」纳入');
    expect(s).toContain('seenSw');
  });
});
