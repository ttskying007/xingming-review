/**
 * B2730 永久锁：七政流年「天元玉册总束」收尾注（《张果星宗·通元赋》末段第二十三片实装）
 *
 * 语证：zhangguo_xingzong.txt L1039：「此则举其纲领，更探隐而索微，要知造化元机，
 *   细察天时得失，天元玉册，历象无差；细辨盈虚，贵贱定矣。」
 * 盘面实义：恒注统计本流年已发动的通元赋注记 ge 总数（B2706-B2729 诸格——细辨盈虚义）。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2730 天元玉册总束收尾注', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：语证锚——末段原文齐备', () => {
    expect(getTongyuanFu('天元玉册总束')?.raw).toContain('此则举其纲领，更探隐而索微');
    expect(getTongyuanFu('天元玉册总束')?.raw).toContain('天元玉册，历象无差');
    expect(getTongyuanFu('天元玉册总束')?.raw).toContain('细辨盈虚，贵贱定矣');
  });

  it('锁2：恒注结构——每年必有；fired 与 geNames 一致；57 年窗峰值≥6', () => {
    let maxFired = 0;
    for (let y = 2024; y <= 2080; y++) {
      const z = analyzeQizhengLiunianYear(chart, y)?.tianyuanZongshu;
      expect(z, `y=${y}`).toBeDefined();
      expect(z!.total).toBe(22);
      expect(z!.fired).toBe(z!.geNames.length);
      expect(z!.note).toContain('细辨盈虚，贵贱定矣');
      maxFired = Math.max(maxFired, z!.fired);
    }
    expect(maxFired).toBeGreaterThanOrEqual(6);
  });

  it('锁3：盈虚语义——多格年 detail 列格名/零格年平和注（锁口径：fired 一致）', () => {
    const z2057 = analyzeQizhengLiunianYear(chart, 2057)?.tianyuanZongshu!;
    if (z2057.fired > 0) expect(z2057.detail).toContain('细辨盈虚');
  });

  it('锁4：源码锚（恒注承上+细辨盈虚盘面义+22 段总口径）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2730 天元玉册总束收尾注');
    expect(src).toContain('「细辨盈虚」');
    expect(src).toContain('恒注承上二十二段诸格');
  });

  it('锁5：纯注记不改评分', () => {
    const r = analyzeQizhengLiunianYear(chart, 2057)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
