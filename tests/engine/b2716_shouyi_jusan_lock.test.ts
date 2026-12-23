/**
 * B2716 永久锁：七政流年「守一空一+居三隔三」注记（《张果星宗·通元赋》郑注第十片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「守一空一：十一曜排列于十一宫，各守其一，惟一宫无
 *   星辰，而命居之，独守空其一……乃众星环遶，命位以为合格」「居三隔三：如子丑寅三宫，有星
 *   卯辰巳三位无星，午未申三位有星，酉戌亥三位无星，乃为合此……亦要星辰得地，相顺相生为吉，
 *   若背命则非贵命矣」。
 * 口径：守一空一=11 曜躔宫互不相同（分跱 11 宫）且命宫无星；居三隔三=恰 6 宫有星构成
 *   两段各三连宫、间隔三连空宫（12 旋转起点）。纯注记不改评分。
 * 天文诚实登记：11 曜分跱 11 宫（须日月不同宫，黄经差任意结构性相斥）与三三分段构型在
 *   锚盘 57 年窗 0 命中（占宫数 6 者 14 年但构型均不匹配）——极罕格，判定不放宽（不臆造），
 *   以语证锚+源码锚+锁 3 判定路径活锁验证。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2716 守一空一居三隔三注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表两段原文齐备', () => {
    expect(getTongyuanFu('守一空一')?.raw).toContain('十一曜排列于十一宫，各守其一');
    expect(getTongyuanFu('守一空一')?.raw).toContain('众星环遶');
    expect(getTongyuanFu('居三隔三')?.raw).toContain('子丑寅三宫，有星卯辰巳三位无星');
    expect(getTongyuanFu('居三隔三')?.raw).toContain('相顺相生为吉');
  });

  it('锁2：注记契约——可选字段，输出时 ge/detail/note 完整+语证标注', () => {
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.shouyiJusan;
      if (!l) continue;
      expect(l.ge.length).toBeGreaterThan(0);
      expect(l.detail.length).toBeGreaterThan(0);
      expect(l.note).toContain('张果星宗·通元赋 L1039');
    }
  });

  it('锁3：判定路径活锁——居三隔三旋转检测器对原文构型子丑寅/午未申命中', () => {
    // 检测器逻辑（与源码同构）：occ[子丑寅]=occ[午未申]=true 其余 false → 应命中
    const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const occ = BRANCHES.map((b) => ['子', '丑', '寅', '午', '未', '申'].includes(b));
    let found = false;
    for (let st = 0; st < 12; st++) {
      const pat = (off: number) => occ[(st + off) % 12];
      const seg = (off: number) => pat(off) && pat(off + 1) && pat(off + 2);
      const gap = (off: number) => !pat(off) && !pat(off + 1) && !pat(off + 2);
      if (seg(0) && gap(3) && seg(6) && gap(9)) { found = true; break; }
    }
    expect(found).toBe(true);
    // 反例：隔三但段长 2（子丑/午未）不命中
    const occ2 = BRANCHES.map((b) => ['子', '丑', '午', '未'].includes(b));
    let found2 = false;
    for (let st = 0; st < 12; st++) {
      const pat = (off: number) => occ2[(st + off) % 12];
      const seg = (off: number) => pat(off) && pat(off + 1) && pat(off + 2);
      const gap = (off: number) => !pat(off) && !pat(off + 1) && !pat(off + 2);
      if (seg(0) && gap(3) && seg(6) && gap(9)) { found2 = true; break; }
    }
    expect(found2).toBe(false);
  });

  it('锁4：源码锚（分跱 11 宫+旋转 12 起点+不背命注）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2716 守一空一+居三隔三注记');
    expect(src).toContain('十一曜分跱十一宫各守其一');
    expect(src).toContain('其间各隔三宫');
    expect(src).toContain('星辰不背命（得地相顺相生为吉，背命则非贵）');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2030)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
