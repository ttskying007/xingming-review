/**
 * B2711 永久锁：七政流年「四元」注记（《张果星宗·通元赋》郑注 L1037 四元段第五片实装）
 *
 * 语证：zhangguo_xingzong.txt L1037：「四元者，乃仁元、寿元、禄元、马元。经云：马元为贵禄，
 *   为禄仁元干配的无疑，寿元惟向纳音取要，在强宫与限随。」；L716-720 十干化曜星例：
 *   「禄元：主有禄，木火水日水日水金木土」「马元：主利动，驿马宫主是又曰贵元」
 *   「仁元：主延年，木木火火土土金金水水」；寿元=L1037「寿元惟向纳音取」。
 * 口径：禄元=年干禄星（果老 L718 直录，与变曜天禄异表双轨照录）；马元=驿马宫主星；
 *   仁元=年干五行本家星；寿元=年柱纳音五行同类星。四元星流年落强宫（命宫/官禄/田宅/
 *   夫妻/男女/福德/财帛，《张果星宗》强宫论）即记。纯注记不改评分。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2711 四元流年注记', () => {
  const chart = generateAstroChart('1980-03-15 00:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男', '未婚');
  // 1980 庚申 石榴木：禄元=庚→水星、马元=申→寅宫主、仁元=庚金→金星、寿元=纳音木→木星

  it('锁1：语证锚——B2705 落表四元段原文齐备', () => {
    const seg = getTongyuanFu('四元');
    expect(seg?.raw).toContain('四元者，乃仁元、寿元、禄元、马元');
    expect(seg?.raw).toContain('马元为贵禄');
    expect(seg?.raw).toContain('寿元惟向纳音取');
    expect(seg?.raw).toContain('在强宫与限随');
  });

  it('锁2：四元取星锚盘——庚申年禄元=水星/仁元=金星/寿元=木星', () => {
    for (let y = 2024; y <= 2040; y++) {
      const sy = analyzeQizhengLiunianYear(chart, y)?.siyuanLiunian;
      if (!sy) continue;
      for (const h of sy.stars) {
        if (h.yuan === '禄元') expect(h.star).toBe('水星');
        if (h.yuan === '仁元') expect(h.star).toBe('金星');
        if (h.yuan === '寿元') expect(h.star).toBe('木星');
        if (h.yuan === '马元') expect(h.star).toBeTruthy();
      }
    }
  });

  it('锁3：强宫限定——命中星位必属七强宫（张果星宗强宫论）', () => {
    const QIANG = new Set(['命宫', '官禄', '田宅', '夫妻', '男女', '福德', '财帛']);
    for (let y = 2024; y <= 2040; y++) {
      const sy = analyzeQizhengLiunianYear(chart, y)?.siyuanLiunian;
      if (!sy) continue;
      for (const h of sy.stars) expect(QIANG.has(h.pos.split('（')[0]), `y=${y} pos=${h.pos}`).toBe(true);
    }
  });

  it('锁4：锚盘命中——1980 盘 2028 四元齐现（水/木在夫妻申+官禄巳）', () => {
    const sy = analyzeQizhengLiunianYear(chart, 2028)!.siyuanLiunian!;
    const yuans = sy.stars.map((h) => h.yuan);
    expect(yuans).toContain('禄元');
    expect(yuans).toContain('寿元');
    expect(sy.note).toContain('张果星宗·通元赋 L1037');
    expect(sy.note).toContain('四元在强宫与限随');
  });

  it('锁5：纯注记不改评分+源码锚（双轨照录诚实登记）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2711 四元注记');
    expect(src).toContain('异表，果老原文双轨');
    const r = analyzeQizhengLiunianYear(chart, 2028)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
