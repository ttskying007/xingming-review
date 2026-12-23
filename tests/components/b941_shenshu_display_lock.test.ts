/**
 * B941 永久测试：三大神数显示缺口补建（用户指令③）
 *
 * 审计：解析 `ShaoziResult` / `HuangjiResult` 全字段对拍 src/components 消费面：
 *   - ShaoziResult：`huntianResult`（混天四推：宫/宫五行/妻财爻/官鬼爻/财运条文/
 *     职业条文/寿元推演）零引用。
 *   - HuangjiResult：`natalGuaCiAndDaxiang`（本命卦卦辞+大象传）、`personalizedReading`
 *     （个人化解读 ~300 字）、`cosmicFitScore`（元会运世契合度 0-20）、
 *     `baziGuaScore`（四柱×值年卦 0-20）、`sixMonthlyCalendar`（正统六值月卦，每卦
 *     管两月，冬至起）、`yearDerivation`（原法值年卦推导链，引擎内标注已弃用仅参考）
 *     共 6 项零引用。
 * → NumerologyPanel 全部补建展示。
 *
 * 注：这些字段访问均经 `npx tsc --noEmit` 类型校验（字段名/结构错误会直接编译失败），
 * 本测试补静态接线锁 + 引擎侧赋值证据。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

function read(p: string): string {
  return readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
}

describe('B941 邵子混天四推显示', () => {
  const s = read('src/components/panels/NumerologyPanel.tsx');

  it('huntianResult 及其子项已渲染', () => {
    expect(s).toContain('shaoziResult.huntianResult');
    expect(s).toContain('混天四推');
    for (const f of ['ht.gong', 'ht.gongWx', 'ht.caiYao', 'ht.guiYao', 'ht.cai', 'ht.zhi', 'ht.shouMing']) {
      expect(s, `${f} 未渲染`).toContain(f);
    }
  });

  it('引擎侧确实产出 huntianResult（后宫命卦存在时）', () => {
    const eng = read('src/engine/shaozi/shaozi_engine.ts');
    expect(eng).toMatch(/huntianResult/);
    expect(eng).toMatch(/导出|huntianResult,/m);
  });

  it('寿元推演字段按 HtShouMingResult 实际契约渲染（shouYear/exact/sum/tiaowen）', () => {
    expect(s).toContain('shouMing.shouYear');
    expect(s).toContain('shouMing.exact');
    expect(s).toContain('shouMing.tiaowen');
    // 不得使用不存在的字段名（曾误用 shouNian/note）
    expect(s).not.toContain('shouMing.shouNian');
    expect(s).not.toContain('shouMing.note');
  });
});

describe('B941 皇极六项显示', () => {
  const s = read('src/components/panels/NumerologyPanel.tsx');

  it('本命卦辞·大象传 已渲染（含解读与出处）', () => {
    expect(s).toContain('huangjiResult.natalGuaCiAndDaxiang');
    expect(s).toContain('本命卦卦辞·大象传');
    for (const f of ['guaCi', 'daxiang', 'guaCiReading', 'daxiangReading', 'source']) {
      expect(s, `natalGuaCiAndDaxiang.${f} 未渲染`).toContain(`natalGuaCiAndDaxiang.${f}`);
    }
  });

  it('个人化解读 + 评分分解（cosmicFitScore/baziGuaScore）已渲染', () => {
    expect(s).toContain('huangjiResult.personalizedReading');
    expect(s).toContain('个人化解读');
    expect(s).toContain('huangjiResult.cosmicFitScore');
    expect(s).toContain('huangjiResult.baziGuaScore');
    expect(s).toContain('元会运世契合度');
  });

  it('正统六值月卦 已渲染（月份对/节气/卦/变爻/分值/解读）', () => {
    expect(s).toContain('huangjiResult.sixMonthlyCalendar');
    expect(s).toContain('正统六值月卦');
    for (const f of ['monthPair', 'startSolarTerm', 'endSolarTerm', 'hexagramNumber', 'changingYao', 'interpretation', 'averageScore']) {
      expect(s, `sixMonthlyCalendar.${f} 未渲染`).toContain(f);
    }
  });

  it('原法值年卦推导链 已渲染且保留「已弃用·仅参考」诚实标注', () => {
    expect(s).toContain('huangjiResult.yearDerivation');
    expect(s).toContain('原法值年卦推导链');
    expect(s).toContain('已弃用·仅参考');
    for (const f of ['huiGua', 'yunGua', 'shiGua', 'nianGua', 'method']) {
      expect(s, `yearDerivation.${f} 未渲染`).toContain(`yearDerivation.${f}`);
    }
  });

  it('引擎侧六项赋值证据（非幽灵键）', () => {
    const eng = read('src/engine/huangji/huangji_engine.ts');
    for (const f of ['natalGuaCiAndDaxiang', 'personalizedReading', 'cosmicFitScore', 'baziGuaScore', 'sixMonthlyCalendar', 'yearDerivation']) {
      expect(eng, `${f} 无引擎赋值`).toContain(f);
    }
  });
});
