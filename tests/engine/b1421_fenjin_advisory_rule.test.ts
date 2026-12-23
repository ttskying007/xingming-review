/**
 * B1421：分金兼向断语规则化锁——《二十四山罗经》48 条逐字语证接入
 * 阴宅穴位坐向输出（fenjinAdvisory，advisory 不计分）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getFenjinAdvisory } from '../../src/engine/fengshui/yin/fenjin_advisory';
import { ershisishanLuojingPassages } from '../../src/engine/fengshui/passages/ershisishan_luojing';

describe('B1421 分金兼向断语规则化', () => {
  it('锁1：兼向查表命中——逐字断语+语证标注', () => {
    const adv = getFenjinAdvisory('壬', '子');
    expect(adv).toBeDefined();
    expect(adv!.tag).toBe('壬山兼子');
    // 逐字断语与语料条文一致
    const src = ershisishanLuojingPassages.find(p => p.text.startsWith('壬山兼子：'));
    expect(src).toBeDefined();
    expect(adv!.text).toBe(src!.text);
    expect(adv!.passageId).toBe(src!.id);
    expect(adv!.sourceVerification).toBe('verified_original');
    expect(adv!.disclaimer).toContain('不计入评分');
    // 第二例（逆时针兼向）
    const adv2 = getFenjinAdvisory('亥', '壬');
    expect(adv2!.tag).toBe('亥山兼壬');
    expect(adv2!.text).toBe(ershisishanLuojingPassages.find(p => p.text.startsWith('亥山兼壬：'))!.text);
  });

  it('锁2：诚实缺省——正线/缺参/非语料配对不产', () => {
    // 正线（非兼）：luopan_engine jianDetails.jianSitting=null
    expect(getFenjinAdvisory('壬', null)).toBeUndefined();
    expect(getFenjinAdvisory('壬', undefined)).toBeUndefined();
    // 缺坐山
    expect(getFenjinAdvisory(undefined, '子')).toBeUndefined();
    // 非相邻山（语料无此配对，48 对均为相邻山）
    expect(getFenjinAdvisory('壬', '午')).toBeUndefined();
    // 48 条索引全量可查（每山两邻山表完备）
    let hits = 0;
    for (const p of ershisishanLuojingPassages) {
      const m = p.text.match(/^(.)山兼(.)：/);
      if (m && getFenjinAdvisory(m[1], m[2])) hits++;
    }
    expect(hits).toBe(48);
  });

  it('锁3：源码接线锁——XuePoint 字段 + yin/index 两处输出 + UI 渲染', () => {
    const types = readFileSync('src/engine/fengshui/types.ts', 'utf-8');
    expect(types.includes('fenjinAdvisory?:')).toBe(true);
    const idx = readFileSync('src/engine/fengshui/yin/index.ts', 'utf-8');
    expect(idx.includes("from './fenjin_advisory.ts'")).toBe(true);
    expect(idx.includes('getFenjinAdvisory(ptSittingName, p.luopan?.jianDetails?.jianSitting)')).toBe(true);
    expect((idx.match(/getFenjinAdvisory\(/g) || []).length).toBe(2); // per-point + 主穴
    const ui = readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf-8');
    expect(ui.includes('p.fenjinAdvisory')).toBe(true);
    expect(ui.includes('不计分 advisory')).toBe(true);
  });
});
