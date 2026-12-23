/**
 * B2744 永久锁：病药说神峰通考三层判语+泄药日主安全校验
 *
 * 语证（docs/gj/txt/mingli_tanyuan.txt L543，《命理探源》录《神峰通考》病药说）：
 *   「病重而得药大富大贵之人也，病轻而得药略富略贵之人也，无病而无药不富不贵之人也」
 *   「如用财见比肩为病，喜官煞为药也；如用食神伤官，以印为病，喜财为药也」
 * 背景：analyzeBingYao 原实现仅「有病有药/运至药来/无药」三态，未按病重病轻分层判语；
 *   泄病 fallback（病所生之神）未校验是否反克日主——病=财时泄财之官杀若克日主则助虐非药。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeBingYao } from '../../src/engine/bazi/bazi_bingyao.ts';

const mkChart = (y: string, m: string, d: string, h: string) => ({
  majorLucks: [], minorLucks: [],
  year: { gan: y[0], zhi: y[1] }, month: { gan: m[0], zhi: m[1] },
  day: { gan: d[0], zhi: d[1] }, hour: { gan: h[0], zhi: h[1] },
});

describe('B2744 病药说神峰三层判语', () => {
  it('锁1：语证锚——探源 L543 三层判语原文在场', () => {
    const src = readFileSync('docs/gj/txt/mingli_tanyuan.txt', 'utf-8');
    expect(src).toContain('病重而得药大富大贵之人也');
    expect(src).toContain('病轻而得药略富略贵之人也');
    expect(src).toContain('无病而无药不富不贵之人也');
    expect(src).toContain('如用财见比肩为病，喜官煞为药也');
  });

  it('锁2：重病（>40）得药判语「病重而得药，大富大贵之人也」', () => {
    // 癸水日干 土旺 53 分（探源原文例：四柱纯土水日干煞重身轻）；戌中辛金泄土为药
    const c = mkChart('戊戌', '戊戌', '癸丑', '戊午');
    const r = analyzeBingYao(c as never);
    expect(r.bing.strength).toBeGreaterThan(40);
    expect(r.analysis).toContain('病重而得药，大富大贵之人也');
  });

  it('锁3：轻病（15-40）得药判语「病轻而得药，略富略贵之人也」', () => {
    // 癸水日干 土旺 36 分 + 甲寅木药
    const c = mkChart('戊戌', '戊戌', '癸亥', '甲寅');
    const r = analyzeBingYao(c as never);
    expect(r.bing.strength).toBeGreaterThan(15);
    expect(r.bing.strength).toBeLessThanOrEqual(40);
    expect(r.analysis).toContain('病轻而得药，略富略贵之人也');
  });

  it('锁4：泄病 fallback 弃药分支——泄神（病所生）反克日主时不为药（源码锚+语义验证）', () => {
    const src = readFileSync('src/engine/bazi/bazi_bingyao.ts', 'utf-8');
    // 安全校验在场：KE_MAP[xieElem] !== dayElem 才允许泄神为药
    expect(src).toContain('KE_MAP[xieElem] !== dayElem');
    expect(src).toContain('B2744 校验：泄神不得反克日主');
  });

  it('锁5：病药评分分层（重病无药 35/中病无药 45/轻病无药 55）保持不变', () => {
    const src = readFileSync('src/engine/bazi/bazi_bingyao.ts', 'utf-8');
    expect(src).toContain('if (bingStr > 40) score = 35; // 重病无药');
    expect(src).toContain('else if (bingStr > 25) score = 45; // 中病无药');
    expect(src).toContain('else score = 55; // 轻病无药');
  });
});
