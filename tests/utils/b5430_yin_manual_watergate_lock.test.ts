/**
 * B5430 —— 手动修正当前值漏了 waterGate / waterGateLock
 *
 * B5423 的常见键表覆盖朝向/坐山/穴位/来去水/明堂/龙脉/入首，
 * 但 `waterGate`（水口坐标+关锁）与 `waterGateLock` 仍无当前值。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_manual')!;
const build = (details: Record<string, unknown>) => buildFengshuiSectionBlocks({ type: 'yin', data: { results: [{ details }] }, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5430 水口覆盖值', () => {
  it('① waterGate 显示坐标+关锁，waterGateLock 显示关锁状态', () => {
    const text = build({
      manualOverrides: ['waterGate', 'waterGateLock'],
      waterGateInfo: { position: [34.6, 112.4], isLocked: true },
    });
    expect(text).toContain('水口');
    expect(text).toContain('34.6, 112.4（已关锁）');
    expect(text).toContain('水口关锁');
    expect(text).toContain('已关锁');
  });

  it('② 无 waterGateInfo 不出值，仅要素名', () => {
    const text = build({ manualOverrides: ['waterGate'] });
    expect(text).toContain('水口');
    expect(text).not.toContain('手动修正当前值');
  });
});
