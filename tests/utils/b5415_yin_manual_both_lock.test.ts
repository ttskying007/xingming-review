/**
 * B5415 —— manualOverrides 与 corrections 同时存在时，后者被 early return 静默丢掉
 *
 * B5387 先 `if (keys.length) return ...`，再读 corrections；一份报告若两者都有，
 * 只显示要素清单，moveXue/moveNode/reroute 补丁在报告里消失。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_manual')!;
const build = (details: Record<string, unknown>) => buildFengshuiSectionBlocks({ type: 'yin', data: { results: [{ details }] }, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5415 手动干预两类记录', () => {
  it('① manualOverrides + corrections 同时输出', () => {
    const text = build({
      manualOverrides: ['facing', 'dragonVein'],
      corrections: [{ type: 'moveXue', note: '左移 5m', appliedAt: '2026-11-30T10:00:00Z' }],
    });
    expect(text).toContain('本次手动修正 2 项要素：朝向、龙脉');
    expect(text).toContain('本次含 1 条人工校正记录');
    expect(text).toContain('穴位移动');
    expect(text).toContain('左移 5m');
  });

  it('② 只有 corrections 仍正常（回归 B5387）', () => {
    const text = build({ corrections: [{ type: 'rerouteSegment', note: '改道' }] });
    expect(text).toContain('人工校正记录');
    expect(text).toContain('龙脉改道');
  });

  it('③ 只有 manualOverrides 仍正常（回归 B5387）', () => {
    expect(build({ manualOverrides: ['facing'] })).toContain('本次手动修正 1 项要素：朝向');
  });
});
