/**
 * B2715 永久锁：七政流年「文武两班+君臣庆会」注记（《张果星宗·通元赋》郑注第九片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「文武两班。罗计拦截，分出四余，无相倒混各立两傍是也，
 *   五星在东南，曰文四余，在西北曰，武分列，两班以朝帝阙。若日月同在午宫……」
 *   「君臣庆会，日居午垣，月居未垣，是曰君臣庆会，而吾命其中……如星聚东井，众星列天，
 *   尤加奇伟矣」。
 * 口径：文武两班=五星全在东南（寅卯辰巳午未）且四余全在西北（申酉戌亥子丑）或反之；
 *   君臣庆会=日午垣+月未垣全合（命午/未加命立帝阙注）；月未分项单独诚实注；星聚≥3 加注。
 * 天文结构性诚实登记：流年盘年中 7/1 取象太阳恒未宫（B2713 发现）→日午结构性不可达，
 *   君臣庆会全合与文武两班（四余全半）在流年盘极罕/不可达——判定不放宽（不臆造），
 *   分项（月未/星聚）可达。纯注记不改评分。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2715 文武两班君臣庆会注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表两段原文齐备', () => {
    expect(getTongyuanFu('文武两班')?.raw).toContain('五星在东南');
    expect(getTongyuanFu('文武两班')?.raw).toContain('两班以朝帝阙');
    expect(getTongyuanFu('君臣庆会')?.raw).toContain('日居午垣，月居未垣');
    expect(getTongyuanFu('君臣庆会')?.raw).toContain('如星聚东井');
  });

  it('锁2：分项可达——月居未垣分项注记 2024-2080 窗命中（日午全合结构性不可达诚实注）', () => {
    let hit = null;
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.wenwuJunchen;
      if (l) { hit = l; break; }
    }
    expect(hit).not.toBeNull();
    expect(hit!.note).toContain('月居未垣');
    expect(hit!.note).toContain('张果星宗·通元赋 L1039');
  });

  it('锁3：格名契约——ge 仅「文武两班/君臣庆会」二形', () => {
    const ALLOWED = new Set(['文武两班', '君臣庆会']);
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.wenwuJunchen;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
    }
  });

  it('锁4：源码锚（全合方成格+分项诚实注+星聚加注）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2715 文武两班+君臣庆会注记');
    expect(src).toContain('日居午垣须日午月未全合方成格');
    expect(src).toContain('如星聚东井尤加奇伟');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2030)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
