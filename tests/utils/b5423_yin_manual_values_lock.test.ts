/**
 * B5423 —— 手动记录只有要素清单，没有当前值
 *
 * 导出说「具体当前值见对应章节」，但覆盖要素分散在多个章节；应在记录里
 * 直接给出常见键的当前值（朝向/坐山/穴位/来水/去水/明堂/龙脉/入首）。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_manual')!;
const build = (details: Record<string, unknown>) => buildFengshuiSectionBlocks({ type: 'yin', data: { results: [{ details }] }, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5423 手动修正当前值', () => {
  it('① 常见键有当前值，不直出键名', () => {
    const text = build({
      manualOverrides: ['facing', 'sitting', 'xuePosition', 'waterEntry', 'waterExit', 'mingTang', 'dragonVein', 'rushouType'],
      facing: 225, sitting: 45, facingMountainName: '坤', sittingMountainName: '艮',
      bestPoints: [{ coordinates: [34.6, 112.4] }],
      waterDetails: { entry: '子', exit: '乾' },
      mingTang: { area: 38700, openness: 100 },
      dragonVeins: [{ level: 'main', path: [[1, 2], [3, 4]], lengthMeters: 500 }],
      dragonClassification: { rushou: { type: '潜龙入首' } },
    });
    expect(text).toContain('手动修正当前值');
    expect(text).toContain('225° 坤');
    expect(text).toContain('45° 艮');
    expect(text).toContain('34.6, 112.4');
    expect(text).toContain('子');
    expect(text).toContain('乾');
    expect(text).toContain('38700㎡');
    expect(text).toContain('2 点 · 500m');
    expect(text).toContain('潜龙入首');
    expect(text).not.toContain('manualOverrides');
  });

  it('② 没有可取值时不出空表', () => {
    const text = build({ manualOverrides: ['peakForm'] });
    expect(text).not.toContain('手动修正当前值');
    expect(text).toContain('峰态');
  });
});
