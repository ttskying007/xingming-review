/**
 * B2608 永久锁：龙真伪前端直注（⑥「前端显示遗漏」——引擎已产出但面板未展示的契约键）
 *
 * 链路：dragon_classify verdictDragonAuthenticity（B2607）→ extended_analysis.dragonAuthenticity
 *   → index.ts details.dragonAuthenticity → useYinDerived.dragonAuthenticityData
 *   → YinResultsPanel「龙法·形态量化」卡「龙真伪」行三态配色（真=emerald/假=rose/存疑=amber）。
 */
import { describe, it, expect } from 'vitest';

const IDX = () => require('fs').readFileSync('src/engine/fengshui/yin/index.ts', 'utf-8').replace(/\r\n/g, '\n');
const DERIVED = () => require('fs').readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf-8').replace(/\r\n/g, '\n');
const PANEL = () => require('fs').readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf-8').replace(/\r\n/g, '\n');

describe('B2608 龙真伪前端直注', () => {
  it('① index.ts details.dragonAuthenticity 契约键', () => {
    expect(IDX()).toContain('dragonAuthenticity: extendedAnalysis?.dragonAuthenticity ?? undefined,');
  });

  it('② useYinDerived 解构 + DragonAuthenticityVerdict 类型断言', () => {
    const d = DERIVED();
    expect(d).toContain('const dragonAuthenticityData = mainResult?.details?.dragonAuthenticity as');
    expect(d).toContain("import('../../../engine/fengshui/yin/dragon_classify').DragonAuthenticityVerdict | undefined;");
    expect(d).toContain('dragonAuthenticityData,');
  });

  it('③ YinResultsPanel「龙真伪」行：三态配色 + verdict/confidence/evidence 直注', () => {
    const p = PANEL();
    expect(p).toContain('dragonAuthenticityData,');
    expect(p).toContain('龙真伪:');
    expect(p).toContain("dragonAuthenticityData.verdict === '真' ? 'text-emerald-400' : dragonAuthenticityData.verdict === '假' ? 'text-rose-400' : 'text-amber-400'");
    expect(p).toContain('Number.isFinite(Number(dragonAuthenticityData.confidence))');
    expect(p).toContain('置信未定');
    expect(p).toContain('B2607 龙真伪联合裁断直注');
  });
});
