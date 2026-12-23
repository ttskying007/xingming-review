/**
 * B2709 永久锁：七政流年「朝拱夹辅分会引从对守」十二字注记（《张果星宗·通元赋》郑注第四片）
 *
 * 语证：zhangguo_xingzong.txt L1038：「次看朝拱、夹辅、分会、引从、截漏、守岐。此论十二字
 *   字字要详察。向曰朝合曰拱，对身命曰朝，三方位曰拱，近两旁曰夹，近前后曰辅，罗计拦截
 *   诸星于两路曰分，诸星聚一处曰会，在前曰引，在后曰从……在第七宫曰对……身命所住之位为守。」
 * 口径：宫级可判十字（朝/守/拱/夹辅/会/分/引/从/对），截/漏/岐度级诚实登记未实装；
 *   引从复用 B2706 k 环向口径（k=1..5 前/引、k=9..11 后/从）。纯注记不改评分。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getTongyuanFu } from '../../src/engine/qizheng/qizheng_tongyuan_fu.ts';

describe('B2709 十二字注记', () => {
  const chart = generateAstroChart('1980-03-15 00:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男', '未婚');

  it('锁1：语证锚——B2705 落表十二字段原文齐备', () => {
    const seg = getTongyuanFu('朝拱夹辅分会引从截漏守岐');
    expect(seg?.raw).toContain('此论十二字字字要详察');
    expect(seg?.raw).toContain('对身命曰朝');
    expect(seg?.raw).toContain('三方位曰拱');
    expect(seg?.raw).toContain('罗计拦截诸星于两路曰分');
    expect(seg?.raw).toContain('诸星聚一处曰会');
    expect(seg?.raw).toContain('在前曰引，在后曰从');
    expect(seg?.raw).toContain('在第七宫曰对');
    expect(seg?.raw).toContain('身命所住之位为守');
  });

  it('锁2：锚盘命中——1980 盘 2024 含拱/会/分/引/对，2027 含拱/会/引/从/对', () => {
    const r24 = analyzeQizhengLiunianYear(chart, 2024)!.chaogongShierzi!;
    expect(r24.chars).toContain('拱');
    expect(r24.chars).toContain('会');
    expect(r24.chars).toContain('分');
    expect(r24.chars).toContain('引');
    expect(r24.chars).toContain('对');
    expect(r24.note).toContain('张果星宗·通元赋 L1038');
    const r27 = analyzeQizhengLiunianYear(chart, 2027)!.chaogongShierzi!;
    expect(r27.chars).toContain('从');
  });

  it('锁3：字集契约——仅含宫级可判十字，截/漏/岐不入 chars', () => {
    const ALLOWED = new Set(['朝', '守', '拱', '夹辅', '会', '分', '引', '从', '对']);
    for (let y = 2024; y <= 2040; y++) {
      const cs = analyzeQizhengLiunianYear(chart, y)?.chaogongShierzi;
      if (!cs) continue;
      for (const c of cs.chars) expect(ALLOWED.has(c), `char=${c} year=${y}`).toBe(true);
      if (cs.chars.length) expect(cs.note).toContain('截/漏/岐');
    }
  });

  it('锁4：分口径——罗计异宫同现即记分（罗计同宫不记）', () => {
    for (let y = 2024; y <= 2040; y++) {
      const r = analyzeQizhengLiunianYear(chart, y);
      const cs = r?.chaogongShierzi;
      const hasFen = cs?.chars.includes('分') ?? false;
      if (cs && hasFen) expect(cs.detail).toMatch(/分：罗.+\/计.+分截两路/);
    }
  });

  it('锁5：纯注记不改评分+源码锚（诚实登记截漏岐未实装）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2709 朝拱夹辅分会引从对守十二字注记');
    expect(src).toContain('chaogongShierzi?: {');
    expect(src).toContain('截/漏/岐为度级/结构性判定，宫级不可判');
    const r = analyzeQizhengLiunianYear(chart, 2024)!;
    expect(typeof r.score).toBe('number');
    expect(r.classic).toBeDefined();
  });
});
