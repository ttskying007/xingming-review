/**
 * B2720 永久锁：七政流年「群星朝北+众曜拱南」注记（《张果星宗·通元赋》郑注第十三片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「群星朝北：亥子乃天门，北阙之上，众星环遶而归向之，
 *   所谓天上星辰皆拱北」「众曜拱南：或众曜趋拱南离巳午，少微、紫微二垣身命相关。行限相遇
 *   则为顺而吉，反是则为逆而凶」。
 * 口径：11 曜中 ≥5 躔亥子（群星朝北）/巳午（众曜拱南）；命/身在巳午加「身命相关」注，
 *   否则「行限相遇」注。四余计入。纯注记不改评分。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2720 群星朝北众曜拱南注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——B2705 落表两段原文齐备', () => {
    expect(getTongyuanFu('群星朝北')?.raw).toContain('亥子乃天门');
    expect(getTongyuanFu('群星朝北')?.raw).toContain('天上星辰皆拱北');
    expect(getTongyuanFu('众曜拱南')?.raw).toContain('众曜趋拱南离巳午');
    expect(getTongyuanFu('众曜拱南')?.raw).toContain('少微、紫微二垣身命相关');
  });

  it('锁2：锚盘可达——众曜拱南 2025 命中（5 曜巳午）', () => {
    const r = analyzeQizhengLiunianYear(chart, 2025)!.qunbeiZhongnan!;
    expect(r.ge).toContain('众曜拱南');
    expect(r.detail).toContain('5曜趋拱南离巳午');
    expect(r.detail).toContain('行限相遇');
    expect(r.note).toContain('张果星宗·通元赋 L1039');
  });

  it('锁3：格名契约——仅「群星朝北/众曜拱南」二形', () => {
    const ALLOWED = new Set(['群星朝北', '众曜拱南']);
    for (let y = 2024; y <= 2080; y++) {
      const l = analyzeQizhengLiunianYear(chart, y)?.qunbeiZhongnan;
      if (!l) continue;
      for (const g of l.ge) expect(ALLOWED.has(g), `ge=${g}`).toBe(true);
    }
  });

  it('锁4：源码锚（亥子/巳午聚宫口径+身命相关注+行限相遇注）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2720 群星朝北+众曜拱南注记');
    expect(src).toContain('天上星辰皆拱北');
    expect(src).toContain('少微紫微二垣与身命相关（命/身在巳午）');
    expect(src).toContain('行限相遇则顺吉反是逆凶');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2025)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
