/**
 * B5410 —— 阴宅封面只有一句话（无标题/坐标/半径/时间）
 *
 * 现场：`yin_cover` 49 字；导出 PDF 封面本应让读者先看到「这是什么盘、在哪、多大范围、何时生成」。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_cover')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5410 阴宅封面信息', () => {
  it('① 标题/坐标/半径/立向/生成时间齐全，时间本地化', () => {
    const text = build({ input: { latitude: 34.6, longitude: 112.4, searchRadiusKm: 1, facing: 180 }, timestamp: '2026-11-30T10:00:00Z' });
    expect(text).toContain('阴宅风水分析报告');
    expect(text).toContain('纬度 34.6');
    expect(text).toContain('分析半径 1 km');
    expect(text).toContain('立向 180°');
    expect(text).toContain('生成时间 2026/11/30');
    expect(text).not.toContain('T10:00:00Z');
  });

  it('② 旧 radiusKm 仍兼容', () => {
    const text = build({ input: { latitude: 34.6, longitude: 112.4, radiusKm: 2, facing: 90 } });
    expect(text).toContain('分析半径 2 km');
  });

  it('③ 无 input 时仍给出标题与体系说明，不伪造坐标', () => {
    const text = build({});
    expect(text).toContain('阴宅风水分析报告');
    expect(text).toContain('寻龙点穴');
    expect(text).not.toContain('纬度');
  });
});
