/**
 * B2745 永久锁：病药说从格前置旁路
 *
 * 背景（B2744 差距登记）：神峰通考病药法不适用从格——从强/从弱/从旺以顺其旺势为用，
 * 局中旺神即「势」非「病」，强立病药反乖从义。analyzeBingYao 增可选 scoring 参数
 * （geJuName 单源=bazi_scoring calcGeJu），从格时返回诚实注记旁路结果。
 * 红线 4：方法论边界诚实标注（从格之势非病，无治病之药可立）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeBingYao } from '../../src/engine/bazi/bazi_bingyao.ts';

const mkChart = (y: string, m: string, d: string, h: string) => ({
  majorLucks: [], minorLucks: [],
  year: { gan: y[0], zhi: y[1] }, month: { gan: m[0], zhi: m[1] },
  day: { gan: d[0], zhi: d[1] }, hour: { gan: h[0], zhi: h[1] },
});

describe('B2745 病药从格旁路', () => {
  it('锁1：从强格旁路——不立病药+顺其旺势注记', () => {
    const c = mkChart('甲午', '丙午', '丙午', '甲午');
    const r = analyzeBingYao(c as never, { geJuName: '从强格' });
    expect(r.analysis).toContain('【病药说·从格旁路】');
    expect(r.analysis).toContain('从格不立病药');
    expect(r.hasYao).toBe(false);
    expect(r.yao.element).toBe('');
    expect(r.analysis).toContain('红线 4');
  });

  it('锁2：从弱格旁路——弃命从势注记（旺神为所从之势）', () => {
    const c = mkChart('戊戌', '戊戌', '癸丑', '戊午');
    const r = analyzeBingYao(c as never, { geJuName: '从弱格' });
    expect(r.analysis).toContain('弃命从势');
    expect(r.analysis).toContain('为所从之势而非「病」');
    expect(r.hasYao).toBe(false);
  });

  it('锁3：无 scoring 参数保持常规病药法（向后兼容）', () => {
    const c = mkChart('戊戌', '戊戌', '癸丑', '戊午');
    const r = analyzeBingYao(c as never);
    expect(r.analysis).not.toContain('从格旁路');
    expect(r.analysis).toContain('【病药说】');
    expect(r.yao.element).toBe('金'); // 泄土之金（土旺无木，金泄土且金生癸水通关）
  });

  it('锁4：bazi_scoring 接线——geJu.name 传入（单源判定）', () => {
    const src = readFileSync('src/engine/bazi/bazi_scoring.ts', 'utf-8');
    expect(src).toContain("analyzeBingYao(baziData, { geJuName: geJu.name })");
  });

  it('锁5：旁路结果评分中性偏上 75（从格为贵格同源 L1655）', () => {
    const c = mkChart('甲午', '丙午', '丙午', '甲午');
    const r = analyzeBingYao(c as never, { geJuName: '从旺格' });
    expect(r.score).toBe(75);
    expect(r.eightMethods[0].method).toBe('通变');
    expect(r.eightMethods[0].application).toContain('从格病药法不适用');
  });
});
