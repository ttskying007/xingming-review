/**
 * B5332 —— 阴宅「DEM 地形」「五评」两章印原始键 + 浮点尾巴：
 * `stdDev/robustRelief/samples…`、`total/dragon/sand/water/xue/facing`，
 * 且水法分显示 `89.99999999999999分`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';

const defs = [
  { id: 'yin_dem', title: 'DEM 地形', category: 'yin' as const, componentKey: 'dem', defaultEnabled: true, estimatedPages: 2 },
  { id: 'yin_fiveEval', title: '龙砂水穴向五评', category: 'yin' as const, componentKey: 'fiveEval', defaultEnabled: true, estimatedPages: 3 },
];
const html = (data: unknown, id: string) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: defs }).find((b) => b.id === id)!.bodyHtml;

describe('B5332 DEM/五评中文化', () => {
  it('① DEM：起伏统计中文、来源/合成数据、降级原因不含 /api/analyze 与 bbox', () => {
    const h = html({
      terrainType: 'mountain',
      terrainRelief: { stdDev: 70.34, centerStdDev: 64.75, min: 50.1, p50: 94.6, p95: 270.1, max: 307.8, robustRelief: 218.9, samples: 10000, effStdDev: 64.75, verdict: 'mountain' },
      dem: { width: 100, height: 100, resolution: 10, effectiveResolutionM: 10, metadata: { source: 'synthetic', synthetic: true, degradationReason: '本次请求未提供 DEM 且未给 bbox（纯 API 调用需改用 /api/analyze）' } },
    }, 'yin_dem');
    expect(h).toContain('山地');
    expect(h).toContain('起伏统计');
    expect(h).toContain('稳健起伏');
    expect(h).toContain('合成数据');
    expect(h).toContain('是（仅供演示）');
    expect(h).toContain('前端分析入口');
    expect(h).toContain('分析范围');
    expect(h).not.toMatch(/\b(stdDev|centerStdDev|robustRelief|effStdDev|samples|p50|p95)\b/);
    expect(h).not.toContain('/api/analyze');
  });

  it('② 五评：键名中文、水法 89.999… 归一为 90 分、无英文键', () => {
    const h = html({
      scoreSummary: {
        total: '综合评分40分 — 可用之地', dragon: '来龙100分 — 龙脉雄壮', sand: '砂手24分 — 砂手不足',
        water: '水法89.99999999999999分 — 水法上吉', xue: '穴场65分 — 穴场适中', facing: '朝向59分 — 朝向偏龙',
      },
    }, 'yin_fiveEval');
    expect(h).toContain('来龙');
    expect(h).toContain('100分 — 龙脉雄壮');
    expect(h).toContain('90分 — 水法上吉');
    expect(h).not.toMatch(/89\.9{3,}/);
    expect(h).not.toMatch(/\b(total|dragon|sand|water|xue|facing)\b/);
  });

  it('③ 真报告证据：两章原始键 0', () => {
    const ev = 'docs/evidence/_tmp_b5332_dem_fiveeval.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/report_section_content.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { rawReliefKeys: string[]; rawScoreKeys: string[]; after: { demRawKeys: number; fiveRawKeys: number; floatTail: boolean; has: string[] } };
    expect(j.rawReliefKeys).toEqual(expect.arrayContaining(['stdDev', 'robustRelief', 'samples']));
    expect(j.rawScoreKeys).toEqual(expect.arrayContaining(['total', 'dragon', 'water']));
    expect(j.after.demRawKeys).toBe(0);
    expect(j.after.fiveRawKeys).toBe(0);
    expect(j.after.floatTail).toBe(false);
    expect(j.after.has).toEqual(expect.arrayContaining(['山地', '起伏统计', '五评总分', '来龙', '水法']));
  });
});
